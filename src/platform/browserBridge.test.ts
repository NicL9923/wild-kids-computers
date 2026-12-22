// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BridgeError } from '../core/platform/bridge.ts';
import { isSafeId } from '../core/platform/names.ts';
import { createBrowserBridge } from './browserBridge.ts';

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const makePng = (tag: number): Uint8Array => Uint8Array.from([...PNG_SIG, tag]);

function keyToString(key: unknown): string {
  if (typeof key === 'string') return `s:${key}`;
  if (Array.isArray(key)) return `a:${JSON.stringify(key)}`;
  throw new Error(`Unsupported fake IDB key: ${String(key)}`);
}

interface FakeKeyRange {
  readonly __fakeBound: true;
  readonly lower: string;
  readonly upper: string;
}

function isFakeKeyRange(value: unknown): value is FakeKeyRange {
  return typeof value === 'object' && value !== null && Reflect.get(value, '__fakeBound') === true;
}

interface StoreData {
  keyPath: string | string[] | null;
  indexes: Map<string, string>;
  entries: Map<string, { key: IDBValidKey; value: unknown }>;
}

class FakeEventTarget {
  private readonly listeners = new Map<string, Array<(event: Event) => void>>();

  addEventListener(type: string, listener: (event: Event) => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(listener);
    this.listeners.set(type, list);
  }

  dispatch(type: string): void {
    const event = new Event(type);
    const list = this.listeners.get(type);
    if (list === undefined) return;
    for (const listener of list.slice()) {
      listener(event);
    }
  }
}

class FakeRequest<T = unknown> extends FakeEventTarget {
  result!: T;
  error: DOMException | null = null;
  transaction: FakeTransaction | null = null;

  succeed(result: T): void {
    this.result = result;
    this.dispatch('success');
  }

  fail(error: DOMException): void {
    this.error = error;
    this.dispatch('error');
  }
}

class FakeCursor {
  private index = 0;
  private readonly items: Array<{ key: IDBValidKey; value: unknown }>;
  private readonly req: FakeRequest<FakeCursor | null>;

  constructor(items: Array<{ key: IDBValidKey; value: unknown }>, req: FakeRequest<FakeCursor | null>) {
    this.items = items;
    this.req = req;
  }

  get value(): unknown {
    return this.items[this.index]?.value;
  }

  continue(): void {
    this.index += 1;
    queueMicrotask(() => {
      this.req.succeed(this.index < this.items.length ? this : null);
    });
  }
}

function extractKey(value: unknown, keyPath: string | string[] | null, explicitKey?: IDBValidKey): IDBValidKey {
  if (keyPath === null) {
    if (explicitKey === undefined) throw new Error('Out-of-line key required.');
    return explicitKey;
  }
  if (typeof keyPath === 'string') {
    if (typeof value !== 'object' || value === null) throw new Error('Expected record object for keyPath.');
    const key: unknown = Reflect.get(value, keyPath);
    if (typeof key !== 'string' && typeof key !== 'number') throw new Error(`Missing key field ${keyPath}`);
    return key;
  }
  if (typeof value !== 'object' || value === null) throw new Error('Expected record object for compound keyPath.');
  return keyPath.map((part) => {
    const piece: unknown = Reflect.get(value, part);
    if (typeof piece !== 'string' && typeof piece !== 'number') throw new Error(`Missing compound key field ${part}`);
    return piece;
  });
}

function cloneValue(value: unknown): unknown {
  if (value instanceof Uint8Array) return value.slice();
  if (Array.isArray(value)) return value.map((item) => cloneValue(item));
  if (typeof value === 'object' && value !== null) {
    const copy: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      copy[k] = cloneValue(v);
    }
    return copy;
  }
  return value;
}

class FakeObjectStore {
  private readonly data: StoreData;
  private readonly tx: FakeTransaction;

  constructor(data: StoreData, tx: FakeTransaction) {
    this.data = data;
    this.tx = tx;
  }

  createIndex(name: string, keyPath: string): object {
    this.data.indexes.set(name, keyPath);
    return { name, keyPath };
  }

  index(name: string): {
    getAll: (key: IDBValidKey) => FakeRequest<unknown[]>;
    getAllKeys: (key: IDBValidKey) => FakeRequest<IDBValidKey[]>;
  } {
    const field = this.data.indexes.get(name);
    if (field === undefined) throw new Error(`Missing index ${name}`);
    const match = (entry: { key: IDBValidKey; value: unknown }, key: IDBValidKey) =>
      typeof entry.value === 'object' && entry.value !== null && Reflect.get(entry.value, field) === key;
    return {
      getAll: (key) =>
        this.tx.schedule(() =>
          [...this.data.entries.values()].filter((entry) => match(entry, key)).map((entry) => cloneValue(entry.value)),
        ),
      getAllKeys: (key) =>
        this.tx.schedule(() =>
          [...this.data.entries.values()].filter((entry) => match(entry, key)).map((entry) => entry.key),
        ),
    };
  }

  get(key: IDBValidKey): FakeRequest {
    return this.tx.schedule(() => {
      const entry = this.data.entries.get(keyToString(key));
      return entry === undefined ? undefined : cloneValue(entry.value);
    });
  }

  count(key: IDBValidKey): FakeRequest<number> {
    return this.tx.schedule(() => (this.data.entries.has(keyToString(key)) ? 1 : 0));
  }

  put(value: unknown, key?: IDBValidKey): FakeRequest<IDBValidKey> {
    const recordKey = extractKey(value, this.data.keyPath, key);
    return this.tx.schedule(() => {
      this.data.entries.set(keyToString(recordKey), { key: recordKey, value: cloneValue(value) });
      return recordKey;
    }, true);
  }

  delete(target: IDBValidKey | FakeKeyRange): FakeRequest<undefined> {
    return this.tx.schedule(() => {
      if (isFakeKeyRange(target)) {
        for (const [k, entry] of this.data.entries.entries()) {
          if (typeof entry.key === 'string' && entry.key >= target.lower && entry.key <= target.upper) {
            this.data.entries.delete(k);
          }
        }
        return undefined;
      }
      this.data.entries.delete(keyToString(target));
      return undefined;
    }, true);
  }

  openCursor(): FakeRequest<FakeCursor | null> {
    const req = new FakeRequest<FakeCursor | null>();
    const items = [...this.data.entries.values()].map((entry) => ({
      key: entry.key,
      value: cloneValue(entry.value),
    }));
    queueMicrotask(() => {
      if (items.length === 0) {
        req.succeed(null);
      } else {
        req.succeed(new FakeCursor(items, req));
      }
    });
    return req;
  }
}

class FakeTransaction extends FakeEventTarget {
  error: DOMException | null = null;
  private readonly stores: Map<string, StoreData>;
  private readonly failWith: DOMException | undefined;
  private readonly isUpgrade: boolean;
  private pending = 0;
  private finished = false;
  private aborted = false;
  private scheduledFinish = false;

  constructor(stores: Map<string, StoreData>, options: { failWith?: DOMException; isUpgrade?: boolean } = {}) {
    super();
    this.stores = stores;
    this.failWith = options.failWith;
    this.isUpgrade = options.isUpgrade ?? false;
    this.scheduleFinish();
  }

  objectStore(name: string): FakeObjectStore {
    const data = this.stores.get(name);
    if (data === undefined) throw new Error(`Missing object store ${name}`);
    return new FakeObjectStore(data, this);
  }

  schedule<T>(work: () => T, isWrite = false): FakeRequest<T> {
    const req = new FakeRequest<T>();
    this.pending += 1;
    queueMicrotask(() => {
      this.pending -= 1;
      if (this.aborted || this.finished) return;
      if (isWrite && this.failWith !== undefined) {
        this.error = this.failWith;
        this.aborted = true;
        this.finished = true;
        req.fail(this.failWith);
        this.dispatch('error');
        this.dispatch('abort');
        return;
      }
      try {
        req.succeed(work());
      } catch (err) {
        const domError =
          err instanceof DOMException ? err : new DOMException(err instanceof Error ? err.message : 'Fake IDB error');
        this.error = domError;
        this.aborted = true;
        this.finished = true;
        req.fail(domError);
        this.dispatch('error');
        this.dispatch('abort');
        return;
      }
      this.scheduleFinish();
    });
    return req;
  }

  abort(): void {
    if (this.finished) return;
    this.aborted = true;
    this.finished = true;
    queueMicrotask(() => this.dispatch('abort'));
  }

  private scheduleFinish(): void {
    if (this.isUpgrade || this.finished || this.scheduledFinish) return;
    this.scheduledFinish = true;
    // Wait a macrotask so microtask continuations inside async bridge methods can queue follow-up requests.
    setTimeout(() => {
      this.scheduledFinish = false;
      if (this.finished || this.aborted) return;
      if (this.pending === 0) {
        this.finished = true;
        this.dispatch('complete');
      } else {
        this.scheduleFinish();
      }
    }, 0);
  }
}

class FakeDatabase extends FakeEventTarget {
  readonly stores: Map<string, StoreData>;
  readonly close = vi.fn<() => void>();
  private readonly onTransaction: (storeNames: string[], mode: IDBTransactionMode) => FakeTransaction;

  constructor(
    stores: Map<string, StoreData>,
    onTransaction: (storeNames: string[], mode: IDBTransactionMode) => FakeTransaction,
  ) {
    super();
    this.stores = stores;
    this.onTransaction = onTransaction;
  }

  get objectStoreNames(): { contains: (name: string) => boolean } {
    return { contains: (name: string) => this.stores.has(name) };
  }

  createObjectStore(name: string, options?: IDBObjectStoreParameters): FakeObjectStore {
    const keyPath = options?.keyPath ?? null;
    if (typeof keyPath !== 'string' && !Array.isArray(keyPath) && keyPath !== null) {
      throw new Error('Unsupported keyPath');
    }
    const data: StoreData = { keyPath, indexes: new Map(), entries: new Map() };
    this.stores.set(name, data);
    return new FakeObjectStore(data, new FakeTransaction(this.stores, { isUpgrade: true }));
  }

  deleteObjectStore(name: string): void {
    this.stores.delete(name);
  }

  transaction(storeNames: string[], mode: IDBTransactionMode): FakeTransaction {
    return this.onTransaction(storeNames, mode);
  }
}

interface FakeIdbHarness {
  factory: IDBFactory;
  stores: Map<string, StoreData>;
  databases: FakeDatabase[];
  openCalls: () => number;
  setNextWriteError: (error: DOMException | undefined) => void;
  setTransactionErrors: (errors: Array<Error | DOMException>) => void;
  seedLegacyV1: (records: unknown[]) => void;
  openInterceptor: ((req: FakeRequest<FakeDatabase>, db: FakeDatabase, attempt: number) => boolean) | undefined;
}

function createFakeIdb(): FakeIdbHarness {
  const stores = new Map<string, StoreData>();
  const databases: FakeDatabase[] = [];
  let version = 0;
  let openCount = 0;
  let nextWriteError: DOMException | undefined;
  let txErrors: Array<Error | DOMException> = [];

  const harness: FakeIdbHarness = {
    stores,
    databases,
    openCalls: () => openCount,
    setNextWriteError: (err) => {
      nextWriteError = err;
    },
    setTransactionErrors: (errors) => {
      txErrors = [...errors];
    },
    openInterceptor: undefined,
    seedLegacyV1: (records) => {
      version = 1;
      const entries = new Map<string, { key: IDBValidKey; value: unknown }>();
      records.forEach((value, index) => {
        entries.set(`s:legacy-${index}`, { key: `legacy-${index}`, value });
      });
      stores.set('pictures', { keyPath: null, indexes: new Map(), entries });
    },
    factory: Reflect.apply(Object.assign, undefined, [
      {},
      {
        open: (_name: string, requestedVersion?: number) => {
          openCount += 1;
          const attempt = openCount;
          const req = new FakeRequest<FakeDatabase>();
          const db = new FakeDatabase(stores, () => {
            const txErr = txErrors.shift();
            if (txErr !== undefined) throw txErr;
            const writeError = nextWriteError;
            nextWriteError = undefined;
            return new FakeTransaction(stores, { failWith: writeError });
          });
          databases.push(db);
          const handled = harness.openInterceptor?.(req, db, attempt) ?? false;
          if (!handled) {
            queueMicrotask(() => {
              const targetVersion = requestedVersion ?? 1;
              if (version < targetVersion) {
                const upgradeTx = new FakeTransaction(stores, { isUpgrade: true });
                req.transaction = upgradeTx;
                req.result = db;
                version = targetVersion;
                req.dispatch('upgradeneeded');
                // Let cursor microtasks settle before dispatching success.
                setTimeout(() => req.succeed(db), 5);
                return;
              }
              req.succeed(db);
            });
          }
          return req;
        },
      },
    ]),
  };

  return harness;
}

function stubFakeKeyRange(): void {
  vi.stubGlobal('IDBKeyRange', {
    bound: (lower: string, upper: string): FakeKeyRange => ({
      __fakeBound: true,
      lower,
      upper,
    }),
  });
}

function createFakeWindow(
  overrides: {
    platform?: string;
    crypto?: Partial<Crypto>;
    search?: string;
    decode?: () => Promise<void>;
    print?: () => void;
  } = {},
): {
  window: Window;
  print: ReturnType<typeof vi.fn<() => void>>;
  getRandomValues: ReturnType<typeof vi.fn<(arr: Uint8Array) => Uint8Array>>;
  createdUrls: string[];
  revokedUrls: string[];
} {
  let seq = 1;
  const createdUrls: string[] = [];
  const revokedUrls: string[] = [];
  vi.stubGlobal('URL', {
    createObjectURL: () => {
      const url = `blob:test-${seq++}`;
      createdUrls.push(url);
      return url;
    },
    revokeObjectURL: (url: string) => {
      revokedUrls.push(url);
    },
  });

  let fill = 0x10;
  const getRandomValues = vi.fn<(arr: Uint8Array) => Uint8Array>((arr) => {
    for (let i = 0; i < arr.length; i += 1) {
      arr[i] = (fill + i) & 0xff;
    }
    fill += 0x11;
    return arr;
  });

  const print = vi.fn<() => void>(overrides.print ?? (() => undefined));
  Object.defineProperty(HTMLImageElement.prototype, 'decode', {
    configurable: true,
    writable: true,
    value: overrides.decode ?? (async () => undefined),
  });

  const fakeCrypto = {
    getRandomValues,
    ...overrides.crypto,
  };

  const fakeWindow: Window = Reflect.apply(Object.assign, undefined, [
    {},
    {
      document,
      navigator: {
        platform: overrides.platform ?? 'Linux x86_64',
        storage: { persist: async () => true },
      },
      crypto: fakeCrypto,
      location: { search: overrides.search ?? '' },
      screen: { width: 1920, height: 1080 },
      print,
      close: vi.fn<() => void>(),
      setTimeout: window.setTimeout.bind(window),
    },
  ]);

  return { window: fakeWindow, print, getRandomValues, createdUrls, revokedUrls };
}

async function bridgeRejection(pending: Promise<unknown>): Promise<{ code: string; message: string }> {
  try {
    await pending;
  } catch (error) {
    if (error instanceof BridgeError) return { code: error.code, message: error.message };
    throw error;
  }
  throw new Error('Expected BridgeError, but promise resolved.');
}

const originalDecodeDescriptor = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'decode');

afterEach(() => {
  document.body.innerHTML = '';
  if (originalDecodeDescriptor !== undefined) {
    Object.defineProperty(HTMLImageElement.prototype, 'decode', originalDecodeDescriptor);
  } else {
    Reflect.deleteProperty(HTMLImageElement.prototype, 'decode');
  }
  vi.useRealTimers();
});

describe('createBrowserBridge', () => {
  it('falls back to crypto.getRandomValues hex IDs when randomUUID is undefined', async () => {
    stubFakeKeyRange();
    const idb = createFakeIdb();
    const page = createFakeWindow({ crypto: { randomUUID: undefined } });
    const bridge = createBrowserBridge({ indexedDB: idb.factory, window: page.window, appVersion: '0.2.0' });

    const saved = await bridge.pictures.save('p1', { png: makePng(1), thumbnail: makePng(2) });
    const copied = await bridge.pictures.copy('p1', saved.id);

    expect(page.getRandomValues).toHaveBeenCalledTimes(2);
    expect(saved.id).toMatch(/^[a-f0-9]{32}$/);
    expect(copied.id).toMatch(/^[a-f0-9]{32}$/);
    expect(copied.id).not.toBe(saved.id);
    expect(isSafeId(saved.id)).toBe(true);
    expect(isSafeId(copied.id)).toBe(true);
  });

  it('uses crypto.randomUUID when available', async () => {
    stubFakeKeyRange();
    const idb = createFakeIdb();
    const randomUUID = vi.fn<Crypto['randomUUID']>(() => '11111111-2222-3333-4444-555555555555');
    const page = createFakeWindow({ crypto: { randomUUID } });
    const bridge = createBrowserBridge({ indexedDB: idb.factory, window: page.window, appVersion: '0.2.0' });

    const saved = await bridge.pictures.save('p1', { png: makePng(1), thumbnail: makePng(2) });

    expect(randomUUID).toHaveBeenCalledOnce();
    expect(saved.id).toBe('11111111-2222-3333-4444-555555555555');
    expect(page.getRandomValues).not.toHaveBeenCalled();
  });

  it('migrates valid legacy v1 pictures, skips invalid rows, and removes the v1 store', async () => {
    stubFakeKeyRange();
    const idb = createFakeIdb();
    idb.seedLegacyV1([
      {
        profileId: 'p1',
        id: 'old-pic',
        place: 'gallery',
        png: makePng(9),
        thumbnail: makePng(8),
        updatedAt: 1_234,
      },
      { profileId: 'p1', id: 'broken' },
    ]);
    const page = createFakeWindow();
    const bridge = createBrowserBridge({ indexedDB: idb.factory, window: page.window, appVersion: '0.2.0' });

    const gallery = await bridge.pictures.list('p1', 'gallery');
    expect(gallery).toEqual([{ id: 'old-pic', updatedAt: 1_234 }]);
    expect(await bridge.pictures.read('p1', 'old-pic', 'picture')).toEqual(makePng(9));
    expect(await bridge.pictures.read('p1', 'old-pic', 'thumbnail')).toEqual(makePng(8));
    expect(idb.stores.has('pictures')).toBe(false);
  });

  it('retries opening once when db.transaction throws InvalidStateError, then surfaces BridgeError on a second failure', async () => {
    stubFakeKeyRange();
    const idb = createFakeIdb();
    const page = createFakeWindow();
    const bridge = createBrowserBridge({ indexedDB: idb.factory, window: page.window, appVersion: '0.2.0' });

    await bridge.documents.write('app', '{"ok":true}');
    expect(idb.openCalls()).toBe(1);

    // One stale handle InvalidStateError: clears cache, reopens, succeeds.
    idb.setTransactionErrors([new DOMException('Database closing.', 'InvalidStateError')]);
    expect(await bridge.documents.read('app')).toBe('{"ok":true}');
    expect(idb.openCalls()).toBe(2);

    // Two consecutive InvalidStateErrors: stops after exactly one retry and throws BridgeError('io').
    idb.setTransactionErrors([
      new DOMException('Still closing 1.', 'InvalidStateError'),
      new DOMException('Still closing 2.', 'InvalidStateError'),
    ]);
    expect(await bridgeRejection(bridge.documents.read('app'))).toEqual({
      code: 'io',
      message: 'Still closing 2.',
    });
    expect(idb.openCalls()).toBe(3);
  });

  it('does not retry non-InvalidStateError transaction failures', async () => {
    stubFakeKeyRange();
    const idb = createFakeIdb();
    const page = createFakeWindow();
    const bridge = createBrowserBridge({ indexedDB: idb.factory, window: page.window, appVersion: '0.2.0' });

    await bridge.documents.write('app', '{}');
    expect(idb.openCalls()).toBe(1);

    idb.setTransactionErrors([new DOMException('Store missing.', 'NotFoundError')]);
    expect(await bridgeRejection(bridge.documents.read('app'))).toEqual({
      code: 'io',
      message: 'Store missing.',
    });
    expect(idb.openCalls()).toBe(1);
  });

  it('closes a late-succeeding IDBDatabase handle after blocked rejected the open request', async () => {
    stubFakeKeyRange();
    const idb = createFakeIdb();
    let blockedReq: FakeRequest<FakeDatabase> | undefined;
    let blockedDb: FakeDatabase | undefined;
    idb.openInterceptor = (req, db, attempt) => {
      if (attempt !== 1) return false;
      blockedReq = req;
      blockedDb = db;
      queueMicrotask(() => req.dispatch('blocked'));
      return true;
    };

    const page = createFakeWindow();
    const bridge = createBrowserBridge({ indexedDB: idb.factory, window: page.window, appVersion: '0.2.0' });

    const err = await bridgeRejection(bridge.documents.read('app'));
    expect(err.code).toBe('io');
    expect(err.message).toContain('blocked');
    expect(blockedDb?.close).not.toHaveBeenCalled();

    // Blocking tab closes later and success fires on the already-rejected request.
    if (blockedReq === undefined || blockedDb === undefined) throw new Error('Expected blocked request.');
    blockedReq.succeed(blockedDb);
    expect(blockedDb.close).toHaveBeenCalledOnce();

    // Next call opens a fresh database handle cleanly.
    await bridge.documents.write('app', '{"fresh":true}');
    expect(await bridge.documents.read('app')).toBe('{"fresh":true}');
    expect(idb.openCalls()).toBe(2);
  });

  it('maps QuotaExceededError to storage-full and resets the handle on versionchange and close', async () => {
    stubFakeKeyRange();
    const idb = createFakeIdb();
    const page = createFakeWindow();
    const bridge = createBrowserBridge({ indexedDB: idb.factory, window: page.window, appVersion: '0.2.0' });

    await bridge.documents.write('app', '{}');
    expect(idb.openCalls()).toBe(1);

    idb.setNextWriteError(new DOMException('No room left.', 'QuotaExceededError'));
    expect(await bridgeRejection(bridge.documents.write('app', '{"a":1}'))).toEqual({
      code: 'storage-full',
      message: 'No room left.',
    });

    idb.databases[0]?.dispatch('versionchange');
    expect(idb.databases[0]?.close).toHaveBeenCalledOnce();
    expect(await bridge.documents.read('app')).toBe('{}');
    expect(idb.openCalls()).toBe(2);

    idb.databases[1]?.dispatch('close');
    expect(await bridge.documents.read('app')).toBe('{}');
    expect(idb.openCalls()).toBe(3);
  });

  it('handles setAside collisions and removeProfile isolation', async () => {
    stubFakeKeyRange();
    const idb = createFakeIdb();
    const page = createFakeWindow();
    const bridge = createBrowserBridge({
      indexedDB: idb.factory,
      window: page.window,
      appVersion: '0.2.0',
      now: () => 1_000,
    });

    expect(await bridge.documents.setAside('app')).toBe(false);
    await bridge.documents.write('app', '{"v":1}');
    expect(await bridge.documents.setAside('app')).toBe(true);
    expect(await bridge.documents.read('app')).toBeNull();

    // Second setAside at the same timestamp must not collide with the first.
    await bridge.documents.write('app', '{"v":2}');
    expect(await bridge.documents.setAside('app')).toBe(true);
    const docKeys = [...(idb.stores.get('documents')?.entries.keys() ?? [])];
    expect(docKeys).toHaveLength(2);
    expect(docKeys.some((k) => k.endsWith('-1'))).toBe(true);

    await bridge.documents.write('profile/p1/settings', '{}');
    await bridge.documents.write('profile/p2/settings', '{"keep":true}');
    await bridge.pictures.save('p1', { id: 'pic-a', png: makePng(1), thumbnail: makePng(2) });
    await bridge.pictures.save('p2', { id: 'pic-b', png: makePng(3), thumbnail: makePng(4) });

    await bridge.documents.removeProfile('p1');
    expect(await bridge.documents.read('profile/p1/settings')).toBeNull();
    expect(await bridge.documents.read('profile/p2/settings')).toBe('{"keep":true}');
    expect(await bridge.pictures.list('p1', 'gallery')).toEqual([]);
    expect((await bridge.pictures.list('p2', 'gallery')).map((item) => item.id)).toEqual(['pic-b']);
  });

  it('guards purge with deletionId so concurrent restore and re-delete stay protected', async () => {
    stubFakeKeyRange();
    const idb = createFakeIdb();
    const page = createFakeWindow();
    const bridge = createBrowserBridge({
      indexedDB: idb.factory,
      window: page.window,
      appVersion: '0.2.0',
      now: () => 5_000,
    });

    await bridge.pictures.save('p1', { id: 'art', png: makePng(1), thumbnail: makePng(2) });
    await bridge.pictures.trash('p1', 'art', 'del-1');
    expect(await bridge.pictures.list('p1', 'trash')).toEqual([{ id: 'art', updatedAt: 5_000, deletionId: 'del-1' }]);

    // Saving over a trashed id is refused.
    expect(
      (await bridgeRejection(bridge.pictures.save('p1', { id: 'art', png: makePng(3), thumbnail: makePng(4) }))).code,
    ).toBe('not-found');

    // Mismatched deletionId (including untagged undefined) leaves the record untouched.
    await bridge.pictures.purge('p1', 'art', 'del-other');
    await bridge.pictures.purge('p1', 'art');
    expect(await bridge.pictures.list('p1', 'trash')).toHaveLength(1);

    // Matching deletionId removes both metadata and blobs.
    await bridge.pictures.purge('p1', 'art', 'del-1');
    expect(await bridge.pictures.list('p1', 'trash')).toEqual([]);
    expect((await bridgeRejection(bridge.pictures.read('p1', 'art', 'picture'))).code).toBe('not-found');
    expect((await bridgeRejection(bridge.pictures.read('p1', 'art', 'thumbnail'))).code).toBe('not-found');
  });

  it('normalizes image.decode() failures in printPicture to BridgeError("io") and always cleans up', async () => {
    stubFakeKeyRange();
    const idb = createFakeIdb();
    const failPage = createFakeWindow({
      decode: async () => {
        throw new DOMException('Invalid image data', 'EncodingError');
      },
    });
    const failBridge = createBrowserBridge({ indexedDB: idb.factory, window: failPage.window, appVersion: '0.2.0' });

    expect(await bridgeRejection(failBridge.output.printPicture(makePng(1)))).toEqual({
      code: 'io',
      message: 'Invalid image data',
    });
    expect(failPage.print).not.toHaveBeenCalled();
    expect(document.querySelector('[data-wk-print]')).toBeNull();
    expect(failPage.revokedUrls).toEqual(failPage.createdUrls);

    // Empty DOMException message falls back to readable text.
    const emptyPage = createFakeWindow({
      decode: async () => {
        throw new DOMException('', 'EncodingError');
      },
    });
    const emptyBridge = createBrowserBridge({ indexedDB: idb.factory, window: emptyPage.window, appVersion: '0.2.0' });
    expect(await bridgeRejection(emptyBridge.output.printPicture(makePng(2)))).toEqual({
      code: 'io',
      message: 'Picture could not be decoded.',
    });
    expect(emptyPage.print).not.toHaveBeenCalled();

    // Success prints and cleans up.
    const okPage = createFakeWindow();
    const okBridge = createBrowserBridge({ indexedDB: idb.factory, window: okPage.window, appVersion: '0.2.0' });
    expect(await okBridge.output.printPicture(makePng(3))).toBe('printed');
    expect(okPage.print).toHaveBeenCalledOnce();
    expect(document.querySelector('[data-wk-print]')).toBeNull();
    expect(okPage.revokedUrls).toEqual(okPage.createdUrls);
  });

  it('reports os family from navigator.platform and revokes export URLs after delay', async () => {
    vi.useFakeTimers();
    stubFakeKeyRange();
    const idb = createFakeIdb();
    const page = createFakeWindow({ platform: 'iPad' });
    const bridge = createBrowserBridge({ indexedDB: idb.factory, window: page.window, appVersion: '0.2.0' });

    expect(await bridge.info()).toMatchObject({
      os: 'mac',
      appVersion: '0.2.0',
      isElectron: false,
      host: 'browser',
      quit: false,
    });
    expect(await bridge.output.exportPicture(makePng(1), 'my_art')).toBe('saved');
    expect(page.revokedUrls).toEqual([]);
    vi.advanceTimersByTime(60_000);
    expect(page.revokedUrls).toEqual(page.createdUrls);
  });

  it('pins the round seed only for a test run that asks for one', async () => {
    stubFakeKeyRange();
    const idb = createFakeIdb();
    const infoFor = (search: string) =>
      createBrowserBridge({
        indexedDB: idb.factory,
        window: createFakeWindow({ search }).window,
        appVersion: '0.2.0',
      }).info();

    expect((await infoFor('?wkc-test&wkc-seed=7')).test).toEqual({ seed: 7 });
    for (const search of ['', '?wkc-seed=7', '?wkc-test', '?wkc-test&wkc-seed=banana', '?wkc-test&wkc-seed=-1']) {
      expect((await infoFor(search)).test, search).toBeUndefined();
    }
  });
});

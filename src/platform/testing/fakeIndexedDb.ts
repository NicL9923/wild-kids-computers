import { vi } from 'vitest';

/**
 * Just enough IndexedDB for the browser bridge's tests in Node: stores, indexes, cursors, upgrade,
 * and injectable failures. e2e/browser/bridge.spec.ts runs the same contract against the real one.
 */

function keyToString(key: unknown): string {
  if (typeof key === 'string') return `s:${key}`;
  if (Array.isArray(key)) return `a:${JSON.stringify(key)}`;
  throw new Error(`Unsupported fake IDB key: ${String(key)}`);
}

interface FakeKeyRange {
  readonly __fakeBound: true;
  readonly lower: IDBValidKey;
  readonly upper: IDBValidKey;
}

function isFakeKeyRange(value: unknown): value is FakeKeyRange {
  return typeof value === 'object' && value !== null && Reflect.get(value, '__fakeBound') === true;
}

function keyTypeRank(key: IDBValidKey): number {
  if (typeof key === 'number') return 0;
  if (typeof key === 'string') return 1;
  return 2;
}

/** Matches IndexedDB key ordering for strings and compound arrays of strings/numbers. */
function compareIdbKey(a: IDBValidKey, b: IDBValidKey): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (typeof a === 'string' && typeof b === 'string') return a < b ? -1 : a > b ? 1 : 0;
  if (Array.isArray(a) && Array.isArray(b)) {
    const len = Math.min(a.length, b.length);
    for (let i = 0; i < len; i += 1) {
      const left = a[i];
      const right = b[i];
      if (left === undefined || right === undefined) break;
      const cmp = compareIdbKey(left, right);
      if (cmp !== 0) return cmp;
    }
    return a.length - b.length;
  }
  return keyTypeRank(a) - keyTypeRank(b);
}

function inFakeKeyRange(key: IDBValidKey, range: FakeKeyRange): boolean {
  return compareIdbKey(key, range.lower) >= 0 && compareIdbKey(key, range.upper) <= 0;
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

export class FakeRequest<T = unknown> extends FakeEventTarget {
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

  /** Every record, or those matching a bound range, in key order. */
  getAll(range?: FakeKeyRange): FakeRequest<unknown[]> {
    return this.tx.schedule(() =>
      [...this.data.entries.values()]
        .filter((entry) => range === undefined || inFakeKeyRange(entry.key, range))
        .toSorted((a, b) => compareIdbKey(a.key, b.key))
        .map((entry) => cloneValue(entry.value)),
    );
  }

  /** Every key, or those matching a bound range, in key order. */
  getAllKeys(range?: FakeKeyRange): FakeRequest<IDBValidKey[]> {
    return this.tx.schedule(() =>
      [...this.data.entries.values()]
        .map((entry) => entry.key)
        .filter((key) => range === undefined || inFakeKeyRange(key, range))
        .toSorted((a, b) => compareIdbKey(a, b)),
    );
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
          if (inFakeKeyRange(entry.key, target)) {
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

export class FakeDatabase extends FakeEventTarget {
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

export function createFakeIdb(): FakeIdbHarness {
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
    factory: (() => {
      const fake = {
        open: (_name: string, requestedVersion?: number) => {
          openCount += 1;
          const attempt = openCount;
          const req = new FakeRequest<FakeDatabase>();
          const db = new FakeDatabase(stores, () => {
            const txErr = txErrors.shift();
            if (txErr !== undefined) throw txErr;
            const writeError = nextWriteError;
            nextWriteError = undefined;
            return new FakeTransaction(stores, writeError === undefined ? {} : { failWith: writeError });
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
      };
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- fake implements only the IDBFactory.open method browserBridge uses
      return fake as unknown as IDBFactory;
    })(),
  };

  return harness;
}

export function stubFakeKeyRange(): void {
  vi.stubGlobal('IDBKeyRange', {
    bound: (lower: IDBValidKey, upper: IDBValidKey): FakeKeyRange => ({
      __fakeBound: true,
      lower,
      upper,
    }),
  });
}

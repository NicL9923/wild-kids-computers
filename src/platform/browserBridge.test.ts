// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BridgeError } from '../core/platform/bridge.ts';
import { isSafeId } from '../core/platform/names.ts';
import { createBrowserBridge } from './browserBridge.ts';
import { createFakeIdb, stubFakeKeyRange, type FakeDatabase, type FakeRequest } from './testing/fakeIndexedDb.ts';

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const makePng = (tag: number): Uint8Array => Uint8Array.from([...PNG_SIG, tag]);

function createFakeWindow(
  overrides: {
    platform?: string;
    crypto?: { [K in keyof Crypto]?: Crypto[K] | undefined };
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

  const fake = {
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
    addEventListener: () => undefined,
  };
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- test fake implements only the Window members browserBridge touches
  const fakeWindow = fake as unknown as Window;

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

/** A page whose clipboard the test controls, and whose copy event it can fire by execCommand. */
function supportPage(clipboard: Pick<Clipboard, 'writeText'> | undefined, copyWorks = true) {
  stubFakeKeyRange();
  const page = createFakeWindow();
  Object.defineProperty(page.window.navigator, 'clipboard', { configurable: true, value: clipboard });
  page.window.addEventListener = window.addEventListener.bind(window);
  page.window.removeEventListener = window.removeEventListener.bind(window);
  const copied: string[] = [];
  const appGuard = vi.fn<() => void>();
  document.addEventListener('copy', appGuard, true);
  Object.defineProperty(document, 'execCommand', {
    configurable: true,
    value: () => {
      if (!copyWorks) return false;
      const event = new Event('copy', { bubbles: true, cancelable: true });
      Object.assign(event, {
        clipboardData: { setData: (_type: string, text: string) => copied.push(text) },
      });
      document.body.dispatchEvent(event);
      return true;
    },
  });
  const bridge = createBrowserBridge({
    indexedDB: createFakeIdb().factory,
    window: page.window,
    appVersion: '9.8.7',
  });
  const restore = () => {
    document.removeEventListener('copy', appGuard, true);
    Reflect.deleteProperty(document, 'execCommand');
  };
  return { bridge, copied, appGuard, restore };
}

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
    expect(docKeys).toHaveLength(3);
    expect(docKeys).toContain('s:app.last-good');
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

    // The matching deletionId moves it out of the trash. It stays recently deleted, without the id.
    await bridge.pictures.purge('p1', 'art', 'del-1');
    expect(await bridge.pictures.list('p1', 'trash')).toEqual([]);
    expect(await bridge.pictures.list('p1', 'deleted')).toEqual([{ id: 'art', updatedAt: 5_000, deletedAt: 5_000 }]);
    expect(await bridge.pictures.read('p1', 'art', 'picture')).toEqual(makePng(1));
    expect(await bridge.pictures.read('p1', 'art', 'thumbnail')).toEqual(makePng(2));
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

  it('copies the support details, and nothing else, with the clipboard of the page', async () => {
    const writeText = vi.fn<Clipboard['writeText']>(async () => undefined);
    const { bridge, restore } = supportPage({ writeText });
    expect(await bridge.support.copyDetails()).toBe('copied');
    expect(writeText).toHaveBeenCalledWith(await bridge.support.details());
    expect(writeText.mock.lastCall?.[0]).toContain('9.8.7');
    restore();
  });

  it('copies through the copy event, past the app guard, where the page has no clipboard object', async () => {
    const { bridge, copied, appGuard, restore } = supportPage(undefined);
    // The call must write before it yields: WebKit allows this only straight from the tap.
    const pending = bridge.support.copyDetails();
    expect(copied).toEqual([await bridge.support.details()]);
    expect(await pending).toBe('copied');
    expect(appGuard).not.toHaveBeenCalled();
    restore();
  });

  it('says the copy failed when neither way works', async () => {
    const { bridge, copied, restore } = supportPage(
      { writeText: async () => Promise.reject(new DOMException('Denied', 'NotAllowedError')) },
      false,
    );
    expect(await bridge.support.copyDetails()).toBe('failed');
    expect(copied).toEqual([]);
    restore();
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
    expect((await infoFor('?wkc-test&wkc-seed=7&wkc-seeds=make-ten:9,share-it-out:4')).test).toEqual({
      seed: 7,
      seeds: { 'make-ten': 9, 'share-it-out': 4 },
    });
    expect((await infoFor('?wkc-test&wkc-seed=7&wkc-seeds=make-ten')).test).toBeUndefined();
    for (const search of ['', '?wkc-seed=7', '?wkc-test', '?wkc-test&wkc-seed=banana', '?wkc-test&wkc-seed=-1']) {
      expect((await infoFor(search)).test, search).toBeUndefined();
    }
  });
});

// @vitest-environment node
import { cp, mkdtemp, readdir, readFile, rm, unlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createFileStore } from '../../electron/main/fileStore.ts';
import type { PlatformBridge } from '../core/platform/bridge.ts';
import { RECENTLY_DELETED_MS } from '../core/platform/retention.ts';
import { documentNames } from '../core/platform/names.ts';
import { createBackup, restoreBackup } from '../core/storage/backup.ts';
import { createBrowserBridge } from './browserBridge.ts';
import { createFakeIdb, stubFakeKeyRange } from './testing/fakeIndexedDb.ts';

const PNG_HEAD = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const png = (...extra: number[]) => Uint8Array.from([...PNG_HEAD, ...extra]);
/** Valid 1x1 PNG bytes for tests that pass through backup decode checks. */
const VALID_PNG = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4tYUBAARaAa+SVtFdAAAAAElFTkSuQmCC'),
  (ch) => ch.charCodeAt(0),
);
const sizedPng = (bytes: number, fill: number) => {
  const out = new Uint8Array(bytes).fill(fill);
  out.set(PNG_HEAD);
  return out;
};
const movieData = (frames: string[]) => JSON.stringify({ version: 1, kind: 'movie', speed: 'medium', frames });

function fakeWindow(): Window {
  const storage = new Map<string, string>();
  const fake = {
    navigator: { platform: 'Linux', userAgent: 'test' },
    location: { search: '' },
    document: { fullscreenElement: null },
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => void storage.set(key, value),
    },
    addEventListener: () => undefined,
    crypto: globalThis.crypto,
    setTimeout: globalThis.setTimeout,
  };
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- test fake implements only the Window members browserBridge touches
  return fake as unknown as Window;
}

interface Harness {
  bridge: Pick<PlatformBridge, 'documents' | 'pictures' | 'works'>;
  setNow: (ms: number) => void;
  cleanup: () => Promise<void>;
}

async function openElectron(maxDeletedBytes?: number): Promise<Harness> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'wkc-works-'));
  let clock = 1_700_000_000_000;
  const store = createFileStore(root, {
    now: () => clock,
    ...(maxDeletedBytes !== undefined ? { maxDeletedBytes } : {}),
  });
  return {
    bridge: { documents: store.documents, pictures: store.pictures, works: store.works },
    setNow: (ms) => {
      clock = ms;
    },
    cleanup: () => rm(root, { recursive: true, force: true }),
  };
}

async function openBrowser(maxDeletedBytes?: number): Promise<Harness> {
  stubFakeKeyRange();
  let clock = 1_700_000_000_000;
  const fakeDb = createFakeIdb();
  const bridge = createBrowserBridge({
    indexedDB: fakeDb.factory,
    window: fakeWindow(),
    appVersion: '0.5.0-test',
    now: () => clock,
    ...(maxDeletedBytes !== undefined ? { maxDeletedBytes } : {}),
  });
  return {
    bridge,
    setNow: (ms) => {
      clock = ms;
    },
    cleanup: async () => undefined,
  };
}

describe.each([
  ['electron fileStore', openElectron],
  ['browser indexedDB v3', openBrowser],
])('works storage contract (%s)', (_label, open) => {
  const cleanups: Array<() => Promise<void>> = [];
  afterEach(async () => {
    while (cleanups.length > 0) await cleanups.pop()?.();
  });

  async function setup(maxDeletedBytes?: number) {
    const h = await open(maxDeletedBytes);
    cleanups.push(h.cleanup);
    return h;
  }

  it('saves, updates incrementally, copies idempotently, trashes, restores, purges, and removes profile', async () => {
    const { bridge } = await setup();
    const { works } = bridge;

    const saved = await works.save('p1', 'movie', {
      id: 'm1',
      data: movieData(['f1', 'f2']),
      thumbnail: png(1),
      putAssets: { f1: png(11), f2: png(22) },
    });
    expect(saved.id).toBe('m1');
    expect(await works.profiles()).toEqual(['p1']);
    expect((await works.list('p1', 'movie', 'saved')).items.map((w) => w.id)).toEqual(['m1']);
    expect(await works.readData('p1', 'movie', 'm1')).toBe(movieData(['f1', 'f2']));
    expect(await works.readThumbnail('p1', 'movie', 'm1')).toEqual(png(1));
    expect(await works.listAssets('p1', 'movie', 'm1')).toEqual(['f1', 'f2']);
    expect(await works.readAsset('p1', 'movie', 'm1', 'f2')).toEqual(png(22));

    // Incremental update: add f3, keep f2 untouched, and f1 is dropped automatically by the store.
    await works.save('p1', 'movie', {
      id: 'm1',
      data: movieData(['f2', 'f3']),
      thumbnail: png(2),
      putAssets: { f3: png(33) },
    });
    expect(await works.listAssets('p1', 'movie', 'm1')).toEqual(['f2', 'f3']);
    expect(await works.readAsset('p1', 'movie', 'm1', 'f2')).toEqual(png(22));
    expect(await works.readAsset('p1', 'movie', 'm1', 'f3')).toEqual(png(33));

    // Copy & idempotent retry.
    const copied = await works.copy('p1', 'movie', 'm1', 'm1-copy');
    const retry = await works.copy('p1', 'movie', 'm1', 'm1-copy');
    expect(copied.id).toBe('m1-copy');
    expect(retry.id).toBe('m1-copy');
    expect(await works.listAssets('p1', 'movie', 'm1-copy')).toEqual(['f2', 'f3']);

    // Trash -> refuse overwrite -> restore -> trash -> purge -> restore from deleted.
    await works.trash('p1', 'movie', 'm1-copy', 'del-1');
    await expect(
      works.save('p1', 'movie', { id: 'm1-copy', data: movieData(['f2']), thumbnail: png(9) }),
    ).rejects.toMatchObject({ code: 'not-found' });
    expect((await works.list('p1', 'movie', 'trash')).items.map((w) => w.id)).toEqual(['m1-copy']);
    await works.restore('p1', 'movie', 'm1-copy');
    expect((await works.list('p1', 'movie', 'saved')).items.map((w) => w.id).toSorted()).toEqual(['m1', 'm1-copy']);

    await works.trash('p1', 'movie', 'm1-copy', 'del-2');
    await works.purge('p1', 'movie', 'm1-copy', 'del-2');
    expect((await works.list('p1', 'movie', 'deleted')).items.map((w) => w.id)).toEqual(['m1-copy']);
    await works.restore('p1', 'movie', 'm1-copy');
    expect((await works.list('p1', 'movie', 'deleted')).items).toEqual([]);

    // Removing the profile clears all works.
    await bridge.documents.removeProfile('p1');
    expect((await works.list('p1', 'movie', 'saved')).items).toEqual([]);
    expect(await works.profiles()).toEqual([]);
  });

  it('shares the recently deleted storage limit and 30-day window between pictures and works', async () => {
    const { bridge, setNow } = await setup(150);
    const t0 = 1_700_000_000_000;
    setNow(t0);

    // Delete a 90-byte picture first.
    await bridge.pictures.save('p1', { id: 'old-pic', png: sizedPng(80, 1), thumbnail: png(1, 2) });
    await bridge.pictures.trash('p1', 'old-pic');
    await bridge.pictures.purge('p1', 'old-pic');

    // Delete a ~90-byte movie later. Together (~180B) they exceed 150B, so the older picture drops!
    setNow(t0 + 1_000);
    await bridge.works.save('p1', 'movie', {
      id: 'new-movie',
      data: movieData(['f1']),
      thumbnail: png(3),
      putAssets: { f1: sizedPng(40, 2) },
    });
    await bridge.works.trash('p1', 'movie', 'new-movie');
    await bridge.works.purge('p1', 'movie', 'new-movie');

    expect(await bridge.pictures.list('p1', 'deleted')).toEqual([]);
    expect((await bridge.works.list('p1', 'movie', 'deleted')).items.map((w) => w.id)).toEqual(['new-movie']);

    // Past 30 days, the movie ages out too.
    setNow(t0 + 1_000 + RECENTLY_DELETED_MS + 1);
    expect((await bridge.works.list('p1', 'movie', 'deleted')).items).toEqual([]);
  });

  it('rejects bad work inputs with invalid-argument', async () => {
    const { bridge } = await setup();
    await expect(
      bridge.works.save('p1', 'movie', {
        data: movieData(['f1']),
        thumbnail: Uint8Array.from([1, 2, 3]),
      }),
    ).rejects.toMatchObject({ code: 'invalid-argument' });
    await expect(
      bridge.works.save('p1', 'movie', {
        data: movieData(['f1']),
        thumbnail: png(1),
        putAssets: { f1: Uint8Array.from([9, 9, 9]) },
      }),
    ).rejects.toMatchObject({ code: 'invalid-argument' });
  });

  it('round-trips book and sticker-scene through save, copy, trash, restore, and backup v2', async () => {
    const { bridge } = await setup();
    const { works } = bridge;

    const bookData = JSON.stringify({
      version: 1,
      kind: 'book',
      title: 'Pond day',
      author: 'Sam',
      pages: [{ id: 'p1', pictureAsset: 'page-pic', text: 'A frog hopped.' }],
    });
    const sceneData = JSON.stringify({
      version: 1,
      kind: 'sticker-scene',
      background: { kind: 'picture', assetId: 'bg-pic' },
      stickers: [{ id: 's1', emoji: 'fox', x: 0.4, y: 0.6, size: 1.25, rotation: 45 }],
    });

    await works.save('p1', 'book', {
      id: 'b1',
      data: bookData,
      thumbnail: VALID_PNG,
      putAssets: { 'page-pic': VALID_PNG },
    });
    await works.save('p1', 'sticker-scene', {
      id: 'sc1',
      data: sceneData,
      thumbnail: VALID_PNG,
      putAssets: { 'bg-pic': VALID_PNG },
    });

    // Copy, trash, restore both new kinds.
    await works.copy('p1', 'book', 'b1', 'b1-copy');
    await works.trash('p1', 'book', 'b1-copy', 'del-b');
    expect((await works.list('p1', 'book', 'trash')).items.map((w) => w.id)).toEqual(['b1-copy']);
    await works.restore('p1', 'book', 'b1-copy');
    expect((await works.list('p1', 'book', 'saved')).items.map((w) => w.id).toSorted()).toEqual(['b1', 'b1-copy']);

    await works.copy('p1', 'sticker-scene', 'sc1', 'sc1-copy');
    await works.trash('p1', 'sticker-scene', 'sc1-copy', 'del-s');
    await works.purge('p1', 'sticker-scene', 'sc1-copy', 'del-s');
    expect((await works.list('p1', 'sticker-scene', 'deleted')).items.map((w) => w.id)).toEqual(['sc1-copy']);
    await works.restore('p1', 'sticker-scene', 'sc1-copy');
    expect((await works.list('p1', 'sticker-scene', 'saved')).items.map((w) => w.id).toSorted()).toEqual([
      'sc1',
      'sc1-copy',
    ]);

    // Backup v2 round trip into a fresh profile.
    const profile = { id: 'p1', avatarId: 'fox', colorId: 'poppy', band: 'band-6-8' as const, name: 'Sam' };
    const backup = await createBackup(bridge, {
      profiles: [profile],
      appVersion: '0.5.0-test',
      now: 1_700_000_000_000,
    });
    expect(backup.leftOut).toBe(0);

    const restoredIds: string[] = [];
    const result = await restoreBackup(bridge, backup.bytes, {
      profileCount: 1,
      addProfile: async (profileId, data) => {
        restoredIds.push(profileId);
        return { ok: true, value: { id: profileId, ...data } };
      },
    });
    expect(result.failed).toBeNull();
    expect(result.added).toHaveLength(1);
    const [newId = ''] = restoredIds;
    expect(await works.readData(newId, 'book', 'b1')).toBe(bookData);
    expect(await works.readAsset(newId, 'book', 'b1', 'page-pic')).toEqual(VALID_PNG);
    expect(await works.readData(newId, 'sticker-scene', 'sc1')).toBe(sceneData);
    expect(await works.readAsset(newId, 'sticker-scene', 'sc1', 'bg-pic')).toEqual(VALID_PNG);
  });

  it('rejects malformed manifests, missing or extra assets, duplicate ids, and 65 total assets (findings 8, 18)', async () => {
    const {
      bridge: { works },
    } = await setup();
    await expect(works.save('p1', 'movie', { id: 'bad-json', data: '{', thumbnail: png(1) })).rejects.toMatchObject({
      code: 'invalid-argument',
    });
    await expect(
      works.save('p1', 'movie', {
        id: 'dup-frame',
        data: movieData(['f1', 'f1']),
        thumbnail: png(1),
        putAssets: { f1: png(2) },
      }),
    ).rejects.toMatchObject({ code: 'invalid-argument' });
    await expect(
      works.save('p1', 'book', {
        id: 'dup-page',
        data: JSON.stringify({
          version: 1,
          kind: 'book',
          title: '',
          author: '',
          pages: [
            { id: 'p1', pictureAsset: null, text: 'a' },
            { id: 'p1', pictureAsset: null, text: 'b' },
          ],
        }),
        thumbnail: png(1),
      }),
    ).rejects.toMatchObject({ code: 'invalid-argument' });
    await expect(
      works.save('p1', 'sticker-scene', {
        id: 'dup-sticker',
        data: JSON.stringify({
          version: 1,
          kind: 'sticker-scene',
          background: { kind: 'preset', id: 'meadow' },
          stickers: [
            { id: 's1', emoji: 'fox', x: 0.2, y: 0.2, size: 1, rotation: 0 },
            { id: 's1', emoji: 'owl', x: 0.7, y: 0.7, size: 1, rotation: 0 },
          ],
        }),
        thumbnail: png(1),
      }),
    ).rejects.toMatchObject({ code: 'invalid-argument' });

    await works.save('p1', 'movie', {
      id: 'm1',
      data: movieData(['f1']),
      thumbnail: png(1),
      putAssets: { f1: png(2) },
    });
    // A referenced frame absent from both putAssets and storage must fail and preserve existing work.
    await expect(
      works.save('p1', 'movie', {
        id: 'm1',
        data: movieData(['f1', 'missing']),
        thumbnail: png(9),
      }),
    ).rejects.toMatchObject({ code: 'invalid-argument' });
    // New asset bytes not referenced by the manifest must fail cleanly.
    await expect(
      works.save('p1', 'movie', {
        id: 'm1',
        data: movieData(['f1']),
        thumbnail: png(9),
        putAssets: { extra: png(3) },
      }),
    ).rejects.toMatchObject({ code: 'invalid-argument' });
    // 64 new assets on top of 1 existing asset must fail cleanly.
    const extra64: Record<string, Uint8Array> = {};
    for (let i = 0; i < 64; i += 1) extra64[`x-${i}`] = png(i + 10);
    await expect(
      works.save('p1', 'movie', {
        id: 'm1',
        data: movieData(['f1']),
        thumbnail: png(9),
        putAssets: extra64,
      }),
    ).rejects.toMatchObject({ code: 'invalid-argument' });
    expect(await works.listAssets('p1', 'movie', 'm1')).toEqual(['f1']);
    expect(await works.readThumbnail('p1', 'movie', 'm1')).toEqual(png(1));
  });

  it('supports work ids named trash, deleted, and saved without colliding with folders (finding 12)', async () => {
    const {
      bridge: { works },
    } = await setup();
    for (const id of ['trash', 'deleted', 'saved']) {
      await works.save('p1', 'movie', {
        id,
        data: movieData(['f1']),
        thumbnail: VALID_PNG,
        putAssets: { f1: VALID_PNG },
      });
      await works.copy('p1', 'movie', id, `${id}-copy`);
      await works.trash('p1', 'movie', id);
      expect((await works.list('p1', 'movie', 'trash')).items.map((w) => w.id)).toEqual([id]);
      await works.purge('p1', 'movie', id);
      expect((await works.list('p1', 'movie', 'deleted')).items.map((w) => w.id)).toEqual([id]);
      await works.restore('p1', 'movie', id);
      expect((await works.list('p1', 'movie', 'saved')).items.map((w) => w.id)).toContain(id);
    }
  });

  it('keeps the newer movie over the older picture when purged at the same millisecond (finding 14)', async () => {
    const { bridge, setNow } = await setup(150);
    setNow(1_700_000_000_000);
    await bridge.pictures.save('p1', { id: 'pic-first', png: sizedPng(90, 1), thumbnail: png(1) });
    await bridge.pictures.trash('p1', 'pic-first');
    await bridge.pictures.purge('p1', 'pic-first');

    // Purged AFTER the picture at the exact same millisecond.
    await bridge.works.save('p1', 'movie', {
      id: 'movie-second',
      data: movieData(['f1']),
      thumbnail: png(2),
      putAssets: { f1: sizedPng(40, 2) },
    });
    await bridge.works.trash('p1', 'movie', 'movie-second');
    await bridge.works.purge('p1', 'movie', 'movie-second');

    expect(await bridge.pictures.list('p1', 'deleted')).toEqual([]);
    expect((await bridge.works.list('p1', 'movie', 'deleted')).items.map((w) => w.id)).toEqual(['movie-second']);
  });
});

describe('browser write safety and scoped reads (findings 9, 14, 16)', () => {
  it('snapshots bytes before the first await and aborts on synchronous asset put failure (finding 9)', async () => {
    stubFakeKeyRange();
    const fakeDb = createFakeIdb();
    const bridge = createBrowserBridge({
      indexedDB: fakeDb.factory,
      window: fakeWindow(),
      appVersion: '0.5.0-test',
    });

    // Save initial valid movie.
    await bridge.works.save('p1', 'movie', {
      id: 'm1',
      data: movieData(['f1']),
      thumbnail: png(1),
      putAssets: { f1: png(10) },
    });

    // Mutate and transfer/detach buffers immediately after calling save.
    const nextThumb = png(2);
    const nextFrame = png(20);
    const saving = bridge.works.save('p1', 'movie', {
      id: 'm1',
      data: movieData(['f1', 'f2']),
      thumbnail: nextThumb,
      putAssets: { f2: nextFrame },
    });
    nextThumb[8] = 99;
    nextFrame[8] = 99;
    structuredClone(nextFrame.buffer, { transfer: [nextFrame.buffer] });
    await saving;
    expect(await bridge.works.readThumbnail('p1', 'movie', 'm1')).toEqual(png(2));
    expect(await bridge.works.readAsset('p1', 'movie', 'm1', 'f2')).toEqual(png(20));

    // Inject a synchronous throw on the asset put inside workBlobs.
    const origOpen = fakeDb.factory.open.bind(fakeDb.factory);
    let injected = false;
    const failingFactory = new Proxy(fakeDb.factory, {
      get(target, prop) {
        if (prop === 'open') {
          return (name: string, version?: number) => {
            const req = origOpen(name, version);
            req.addEventListener('success', () => {
              const db = req.result;
              const origTx = db.transaction.bind(db);
              db.transaction = (stores: string | Iterable<string>, mode?: IDBTransactionMode) => {
                const tx = origTx(stores, mode);
                const origStore = tx.objectStore.bind(tx);
                tx.objectStore = (storeName: string) => {
                  const store = origStore(storeName);
                  if (storeName === 'workBlobs') {
                    const origPut = store.put.bind(store);
                    store.put = (value: unknown, key?: IDBValidKey) => {
                      if (
                        !injected &&
                        typeof value === 'object' &&
                        value !== null &&
                        Reflect.get(value, 'file') === 'asset:f3'
                      ) {
                        injected = true;
                        throw new Error('simulated synchronous put failure');
                      }
                      return origPut(value, key);
                    };
                  }
                  return store;
                };
                return tx;
              };
            });
            return req;
          };
        }
        const value: unknown = Reflect.get(target, prop, target);
        if (typeof value === 'function') {
          const bound: unknown = value.bind(target);
          return bound;
        }
        return value;
      },
    });
    const failingBridge = createBrowserBridge({
      indexedDB: failingFactory,
      window: fakeWindow(),
      appVersion: '0.5.0-test',
    });
    await expect(
      failingBridge.works.save('p1', 'movie', {
        id: 'm1',
        data: movieData(['f1', 'f2', 'f3']),
        thumbnail: png(3),
        putAssets: { f3: png(30) },
      }),
    ).rejects.toThrow('simulated synchronous put failure');
    expect(JSON.parse(await bridge.works.readData('p1', 'movie', 'm1'))).toMatchObject({ frames: ['f1', 'f2'] });
    expect(await bridge.works.listAssets('p1', 'movie', 'm1')).toEqual(['f1', 'f2']);
  });

  it('never fetches an unrelated 1 MiB book asset during movie save, copy, or purge (finding 16)', async () => {
    stubFakeKeyRange();
    const fakeDb = createFakeIdb();
    let totalBytesRead = 0;
    const origOpen = fakeDb.factory.open.bind(fakeDb.factory);
    const spyFactory = new Proxy(fakeDb.factory, {
      get(target, prop) {
        if (prop === 'open') {
          return (name: string, version?: number) => {
            const req = origOpen(name, version);
            req.addEventListener('success', () => {
              const db = req.result;
              const origTx = db.transaction.bind(db);
              db.transaction = (stores: string | Iterable<string>, mode?: IDBTransactionMode) => {
                const tx = origTx(stores, mode);
                const origStore = tx.objectStore.bind(tx);
                tx.objectStore = (storeName: string) => {
                  const store = origStore(storeName);
                  if (storeName === 'workBlobs') {
                    const countBytes = (result: unknown) => {
                      const list = Array.isArray(result) ? result : [result];
                      for (const item of list) {
                        if (typeof item === 'object' && item !== null) {
                          const bytes: unknown = Reflect.get(item, 'bytes');
                          if (bytes instanceof Uint8Array) totalBytesRead += bytes.length;
                        }
                      }
                    };
                    const origIndex = store.index.bind(store);
                    store.index = (indexName: string) => {
                      const idx = origIndex(indexName);
                      const origGetAll = idx.getAll.bind(idx);
                      idx.getAll = (query?: IDBValidKey | IDBKeyRange | null) => {
                        const r = origGetAll(query);
                        r.addEventListener('success', () => countBytes(r.result));
                        return r;
                      };
                      return idx;
                    };
                    const origGetAll = store.getAll.bind(store);
                    store.getAll = (query?: IDBValidKey | IDBKeyRange | null) => {
                      const r = origGetAll(query);
                      r.addEventListener('success', () => countBytes(r.result));
                      return r;
                    };
                  }
                  return store;
                };
                return tx;
              };
            });
            return req;
          };
        }
        const value: unknown = Reflect.get(target, prop, target);
        if (typeof value === 'function') {
          const bound: unknown = value.bind(target);
          return bound;
        }
        return value;
      },
    });
    const bridge = createBrowserBridge({
      indexedDB: spyFactory,
      window: fakeWindow(),
      appVersion: '0.5.0-test',
    });

    // Store a 1 MiB book asset.
    await bridge.works.save('p1', 'book', {
      id: 'big-book',
      data: JSON.stringify({
        version: 1,
        kind: 'book',
        title: 'Big',
        author: 'Sam',
        pages: [{ id: 'p1', pictureAsset: 'huge', text: '' }],
      }),
      thumbnail: png(1),
      putAssets: { huge: sizedPng(1024 * 1024, 7) },
    });

    totalBytesRead = 0;
    await bridge.works.save('p1', 'movie', {
      id: 'm1',
      data: movieData(['f1']),
      thumbnail: png(2),
      putAssets: { f1: png(3) },
    });
    expect(totalBytesRead).toBe(0);

    await bridge.works.copy('p1', 'movie', 'm1', 'm1-copy');
    expect(totalBytesRead).toBeLessThan(1024);

    totalBytesRead = 0;
    await bridge.works.trash('p1', 'movie', 'm1-copy');
    await bridge.works.purge('p1', 'movie', 'm1-copy');
    expect(totalBytesRead).toBe(0);
  });

  it('treats legacy 0.4.0 deleted pictures without deletedSeq as older than newer work deletions (finding 14)', async () => {
    stubFakeKeyRange();
    const fakeDb = createFakeIdb();
    const t0 = 1_700_000_000_000;
    // Seed a v2 database with a deleted picture (no deletedSeq).
    await new Promise<void>((resolve, reject) => {
      const openReq = fakeDb.factory.open('wild-kids-computers', 2);
      openReq.addEventListener('upgradeneeded', () => {
        const db = openReq.result;
        db.createObjectStore('documents');
        db.createObjectStore('pictureMeta', { keyPath: ['profileId', 'id'] }).createIndex('byProfile', 'profileId');
        db.createObjectStore('pictureBlobs', { keyPath: ['profileId', 'id', 'file'] }).createIndex(
          'byProfile',
          'profileId',
        );
      });
      openReq.addEventListener('success', () => {
        const db = openReq.result;
        const tx = db.transaction(['pictureMeta', 'pictureBlobs'], 'readwrite');
        tx.objectStore('pictureMeta').put({
          profileId: 'p1',
          id: 'legacy-del',
          place: 'deleted',
          updatedAt: t0,
          deletedAt: t0,
          size: 90,
        });
        tx.objectStore('pictureBlobs').put({
          profileId: 'p1',
          id: 'legacy-del',
          file: 'picture',
          bytes: sizedPng(80, 1),
        });
        tx.objectStore('pictureBlobs').put({
          profileId: 'p1',
          id: 'legacy-del',
          file: 'thumbnail',
          bytes: png(1),
        });
        tx.addEventListener('complete', () => {
          db.close();
          resolve();
        });
        tx.addEventListener('error', () => reject(tx.error));
      });
      openReq.addEventListener('error', () => reject(openReq.error));
    });

    const bridge = createBrowserBridge({
      indexedDB: fakeDb.factory,
      window: fakeWindow(),
      appVersion: '0.5.0-test',
      now: () => t0,
      maxDeletedBytes: 150,
    });
    await bridge.works.save('p1', 'movie', {
      id: 'new-movie',
      data: movieData(['f1']),
      thumbnail: png(2),
      putAssets: { f1: sizedPng(40, 2) },
    });
    await bridge.works.trash('p1', 'movie', 'new-movie');
    await bridge.works.purge('p1', 'movie', 'new-movie');

    expect(await bridge.pictures.list('p1', 'deleted')).toEqual([]);
    expect((await bridge.works.list('p1', 'movie', 'deleted')).items.map((w) => w.id)).toEqual(['new-movie']);
  });
});

describe('desktop damage isolation (finding 15)', () => {
  const dirs: string[] = [];
  afterEach(async () => {
    while (dirs.length > 0) await rm(dirs.pop() ?? '', { recursive: true, force: true });
  });

  it('keeps pictures and other works accessible when one work assets folder becomes a file, and skips cap pruning', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'wkc-damage-'));
    dirs.push(root);
    const t0 = 1_700_000_000_000;
    const first = createFileStore(root, { now: () => t0 });
    await first.pictures.save('p1', { id: 'sun', png: png(42), thumbnail: png(7) });
    await first.works.save('p1', 'movie', {
      id: 'broken-movie',
      data: movieData(['f1']),
      thumbnail: png(1),
      putAssets: { f1: sizedPng(80, 1) },
    });
    await first.works.save('p1', 'movie', {
      id: 'good-movie',
      data: movieData(['f2']),
      thumbnail: png(2),
      putAssets: { f2: sizedPng(80, 2) },
    });
    await first.works.trash('p1', 'movie', 'broken-movie');
    await first.works.purge('p1', 'movie', 'broken-movie');
    await first.works.trash('p1', 'movie', 'good-movie');
    await first.works.purge('p1', 'movie', 'good-movie');

    // Replace broken-movie's active version assets folder with a regular file.
    const brokenDir = path.join(root, 'profile', 'p1', 'works', 'movie', 'deleted', 'broken-movie');
    const ver = (await readFile(path.join(brokenDir, 'current'), 'utf8')).trim();
    const assetsPath = path.join(brokenDir, ver, 'assets');
    await rm(assetsPath, { recursive: true, force: true });
    await writeFile(assetsPath, 'not a directory');

    // Reopen store: gallery picture must stay readable, and cap pruning must NOT delete good-movie or broken-movie.
    const reopened = createFileStore(root, { now: () => t0 + 1_000, maxDeletedBytes: 100 });
    expect((await reopened.pictures.list('p1', 'gallery')).map((p) => p.id)).toEqual(['sun']);
    expect(await reopened.pictures.read('p1', 'sun', 'picture')).toEqual(png(42));
    expect((await reopened.works.list('p1', 'movie', 'deleted')).items.map((w) => w.id)).toEqual(['good-movie']);
    await expect(reopened.works.listAssets('p1', 'movie', 'broken-movie')).rejects.toMatchObject({ code: 'io' });
    // broken-movie folder is still on disk (never destroyed by the cap when its size is unknown).
    expect((await readdir(path.join(root, 'profile', 'p1', 'works', 'movie', 'deleted'))).toSorted()).toContain(
      'broken-movie',
    );
  });

  it('reports every unreadable movie in listing and backup leftOut (finding 5)', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'wkc-leftout-'));
    dirs.push(root);
    const t0 = 1_700_000_000_000;
    const first = createFileStore(root, { now: () => t0 });
    for (const id of ['intact', 'missing-frame', 'missing-manifest', 'bad-pointer']) {
      await first.works.save('p1', 'movie', {
        id,
        data: movieData(['f1']),
        thumbnail: VALID_PNG,
        putAssets: { f1: VALID_PNG },
      });
    }
    const base = path.join(root, 'profile', 'p1', 'works', 'movie', 'saved');
    const missingFrameVer = (await readFile(path.join(base, 'missing-frame', 'current'), 'utf8')).trim();
    await unlink(path.join(base, 'missing-frame', missingFrameVer, 'assets', 'f1.png'));
    const missingManifestVer = (await readFile(path.join(base, 'missing-manifest', 'current'), 'utf8')).trim();
    await unlink(path.join(base, 'missing-manifest', missingManifestVer, 'data.json'));
    await writeFile(path.join(base, 'bad-pointer', 'current'), '!!!corrupt!!!');

    const reopened = createFileStore(root, { now: () => t0 + 1_000 });
    const listed = await reopened.works.list('p1', 'movie', 'saved');
    expect(listed.items.map((w) => w.id).toSorted()).toEqual(['intact', 'missing-frame']);
    expect(listed.unreadable).toBe(2);

    const backup = await createBackup(reopened, {
      profiles: [{ id: 'p1', avatarId: 'fox', colorId: 'poppy', band: 'band-6-8', name: 'Sam' }],
      appVersion: '0.5.0-test',
      now: t0 + 1_000,
    });
    expect(backup.leftOut).toBe(3);
  });

  it('counts a legacy 0.4.0 picture deletion stamp without sequence as older than a new work deletion', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'wkc-seq-legacy-'));
    dirs.push(root);
    const t0 = 1_700_000_000_000;
    const store = createFileStore(root, { now: () => t0, maxDeletedBytes: 150 });
    await store.pictures.save('p1', { id: 'legacy-pic', png: sizedPng(80, 1), thumbnail: png(1) });
    await store.pictures.trash('p1', 'legacy-pic');
    await store.pictures.purge('p1', 'legacy-pic');
    // Rewrite stamp to 0.4.0 format (timestamp only, no sequence).
    const stampPath = path.join(root, 'profile', 'p1', 'pictures', 'deleted', 'legacy-pic.deleted');
    await unlink(stampPath);
    await writeFile(stampPath, String(t0));

    await store.works.save('p1', 'movie', {
      id: 'new-movie',
      data: movieData(['f1']),
      thumbnail: png(2),
      putAssets: { f1: sizedPng(40, 2) },
    });
    await store.works.trash('p1', 'movie', 'new-movie');
    await store.works.purge('p1', 'movie', 'new-movie');

    expect(await store.pictures.list('p1', 'deleted')).toEqual([]);
    expect((await store.works.list('p1', 'movie', 'deleted')).items.map((w) => w.id)).toEqual(['new-movie']);
  });
});

describe('old saved data remains readable', () => {
  const dirs: string[] = [];
  afterEach(async () => {
    while (dirs.length > 0) await rm(dirs.pop() ?? '', { recursive: true, force: true });
  });

  it('opens the 0.4.0 desktop fixture folder cleanly alongside the new works store', async () => {
    const data = await mkdtemp(path.join(os.tmpdir(), 'wkc-v040-'));
    dirs.push(data);
    await cp(path.join(import.meta.dirname, '../core/storage/fixtures/0.4.0'), data, { recursive: true });
    const store = createFileStore(data, { now: () => 1_797_900_000_000 });
    expect(JSON.parse((await store.documents.read(documentNames.app)) ?? '{}')).toMatchObject({ version: 1 });
    expect(JSON.parse((await store.documents.read(documentNames.profiles)) ?? '{}')).toMatchObject({ version: 1 });
    expect(await store.works.profiles()).toEqual([]);
    const files = await readdir(data, { recursive: true });
    expect(files.filter((file) => /corrupt|newer|replaced/.test(file))).toEqual([]);
    expect((await store.pictures.profiles()).length).toBeGreaterThanOrEqual(1);
    const first = (await store.pictures.profiles())[0] ?? '';
    expect((await store.pictures.list(first, 'gallery')).length).toBeGreaterThanOrEqual(1);
    const picId = (await store.pictures.list(first, 'gallery'))[0]?.id ?? '';
    const raw = await store.pictures.read(first, picId, 'picture');
    expect(Buffer.from(raw).equals(await readFile(path.join(data, 'profile', first, 'pictures', `${picId}.png`)))).toBe(
      true,
    );
  });

  it('upgrades a v2 (0.4.0) browser IndexedDB to v3 preserving documents and pictures', async () => {
    stubFakeKeyRange();
    const fakeDb = createFakeIdb();
    // Seed a v2 database matching 0.4.0 layout (no workMeta / workBlobs).
    await new Promise<void>((resolve, reject) => {
      const openReq = fakeDb.factory.open('wild-kids-computers', 2);
      openReq.addEventListener('upgradeneeded', () => {
        const db = openReq.result;
        db.createObjectStore('documents');
        db.createObjectStore('pictureMeta', { keyPath: ['profileId', 'id'] }).createIndex('byProfile', 'profileId');
        db.createObjectStore('pictureBlobs', { keyPath: ['profileId', 'id', 'file'] }).createIndex(
          'byProfile',
          'profileId',
        );
      });
      openReq.addEventListener('success', () => {
        const db = openReq.result;
        const tx = db.transaction(['documents', 'pictureMeta', 'pictureBlobs'], 'readwrite');
        tx.objectStore('documents').put({ text: '{"version":1,"profiles":[]}' }, 'profiles');
        tx.objectStore('pictureMeta').put({
          profileId: 'legacy',
          id: 'old-sun',
          place: 'gallery',
          updatedAt: 1234,
        });
        tx.objectStore('pictureBlobs').put({
          profileId: 'legacy',
          id: 'old-sun',
          file: 'picture',
          bytes: png(42),
        });
        tx.objectStore('pictureBlobs').put({
          profileId: 'legacy',
          id: 'old-sun',
          file: 'thumbnail',
          bytes: png(7),
        });
        tx.addEventListener('complete', () => {
          db.close();
          resolve();
        });
        tx.addEventListener('error', () => reject(tx.error));
      });
      openReq.addEventListener('error', () => reject(openReq.error));
    });

    const bridge = createBrowserBridge({
      indexedDB: fakeDb.factory,
      window: fakeWindow(),
      appVersion: '0.5.0-test',
    });
    expect(await bridge.documents.read('profiles')).toBe('{"version":1,"profiles":[]}');
    expect((await bridge.pictures.list('legacy', 'gallery')).map((p) => p.id)).toEqual(['old-sun']);
    expect(await bridge.pictures.read('legacy', 'old-sun', 'picture')).toEqual(png(42));
    await bridge.works.save('legacy', 'movie', {
      id: 'first-movie',
      data: movieData(['f1']),
      thumbnail: png(3),
      putAssets: { f1: png(9) },
    });
    expect((await bridge.works.list('legacy', 'movie', 'saved')).items.map((w) => w.id)).toEqual(['first-movie']);
  });
});

describe('browser multi-tab deletionId guard for works', () => {
  it('ignores a purge carrying a stale deletionId', async () => {
    const h = await openBrowser();
    await h.bridge.works.save('p1', 'movie', {
      id: 'm1',
      data: movieData(['f1']),
      thumbnail: png(1),
      putAssets: { f1: png(2) },
    });
    await h.bridge.works.trash('p1', 'movie', 'm1', 'del-new');
    await h.bridge.works.purge('p1', 'movie', 'm1', 'del-old');
    expect((await h.bridge.works.list('p1', 'movie', 'trash')).items.map((w) => w.id)).toEqual(['m1']);
    await h.bridge.works.purge('p1', 'movie', 'm1', 'del-new');
    expect((await h.bridge.works.list('p1', 'movie', 'deleted')).items.map((w) => w.id)).toEqual(['m1']);
  });
});

// @vitest-environment node
import { cp, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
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
const sizedPng = (bytes: number, fill: number) => {
  const out = new Uint8Array(bytes).fill(fill);
  out.set(PNG_HEAD);
  return out;
};
const movieData = (frames: string[]) => JSON.stringify({ version: 1, kind: 'movie', speed: 'medium', frames });

function fakeWindow(): Window {
  const storage = new Map<string, string>();
  return Reflect.apply(Object.assign, undefined, [
    {},
    {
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
    },
  ]);
}

interface Harness {
  bridge: Pick<PlatformBridge, 'documents' | 'pictures' | 'works'>;
  setNow: (ms: number) => void;
  cleanup: () => Promise<void>;
}

async function openElectron(maxDeletedBytes?: number): Promise<Harness> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'wkc-works-'));
  let clock = 1_700_000_000_000;
  const store = createFileStore(root, { now: () => clock, maxDeletedBytes });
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
    maxDeletedBytes,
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
    expect((await works.list('p1', 'movie', 'saved')).map((w) => w.id)).toEqual(['m1']);
    expect(await works.readData('p1', 'movie', 'm1')).toBe(movieData(['f1', 'f2']));
    expect(await works.readThumbnail('p1', 'movie', 'm1')).toEqual(png(1));
    expect(await works.listAssets('p1', 'movie', 'm1')).toEqual(['f1', 'f2']);
    expect(await works.readAsset('p1', 'movie', 'm1', 'f2')).toEqual(png(22));

    // Incremental update: add f3, remove f1, keep f2 untouched.
    await works.save('p1', 'movie', {
      id: 'm1',
      data: movieData(['f2', 'f3']),
      thumbnail: png(2),
      putAssets: { f3: png(33) },
      removeAssets: ['f1'],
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
    expect((await works.list('p1', 'movie', 'trash')).map((w) => w.id)).toEqual(['m1-copy']);
    await works.restore('p1', 'movie', 'm1-copy');
    expect((await works.list('p1', 'movie', 'saved')).map((w) => w.id).toSorted()).toEqual(['m1', 'm1-copy']);

    await works.trash('p1', 'movie', 'm1-copy', 'del-2');
    await works.purge('p1', 'movie', 'm1-copy', 'del-2');
    expect((await works.list('p1', 'movie', 'deleted')).map((w) => w.id)).toEqual(['m1-copy']);
    await works.restore('p1', 'movie', 'm1-copy');
    expect(await works.list('p1', 'movie', 'deleted')).toEqual([]);

    // Removing the profile clears all works.
    await bridge.documents.removeProfile('p1');
    expect(await works.list('p1', 'movie', 'saved')).toEqual([]);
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
    expect((await bridge.works.list('p1', 'movie', 'deleted')).map((w) => w.id)).toEqual(['new-movie']);

    // Past 30 days, the movie ages out too.
    setNow(t0 + 1_000 + RECENTLY_DELETED_MS + 1);
    expect(await bridge.works.list('p1', 'movie', 'deleted')).toEqual([]);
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
      thumbnail: png(5),
      putAssets: { 'page-pic': png(15) },
    });
    await works.save('p1', 'sticker-scene', {
      id: 'sc1',
      data: sceneData,
      thumbnail: png(6),
      putAssets: { 'bg-pic': png(16) },
    });

    // Copy, trash, restore both new kinds.
    await works.copy('p1', 'book', 'b1', 'b1-copy');
    await works.trash('p1', 'book', 'b1-copy', 'del-b');
    expect((await works.list('p1', 'book', 'trash')).map((w) => w.id)).toEqual(['b1-copy']);
    await works.restore('p1', 'book', 'b1-copy');
    expect((await works.list('p1', 'book', 'saved')).map((w) => w.id).toSorted()).toEqual(['b1', 'b1-copy']);

    await works.copy('p1', 'sticker-scene', 'sc1', 'sc1-copy');
    await works.trash('p1', 'sticker-scene', 'sc1-copy', 'del-s');
    await works.purge('p1', 'sticker-scene', 'sc1-copy', 'del-s');
    expect((await works.list('p1', 'sticker-scene', 'deleted')).map((w) => w.id)).toEqual(['sc1-copy']);
    await works.restore('p1', 'sticker-scene', 'sc1-copy');
    expect((await works.list('p1', 'sticker-scene', 'saved')).map((w) => w.id).toSorted()).toEqual(['sc1', 'sc1-copy']);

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
    expect(await works.readAsset(newId, 'book', 'b1', 'page-pic')).toEqual(png(15));
    expect(await works.readData(newId, 'sticker-scene', 'sc1')).toBe(sceneData);
    expect(await works.readAsset(newId, 'sticker-scene', 'sc1', 'bg-pic')).toEqual(png(16));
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
    expect((await bridge.works.list('legacy', 'movie', 'saved')).map((w) => w.id)).toEqual(['first-movie']);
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
    expect((await h.bridge.works.list('p1', 'movie', 'trash')).map((w) => w.id)).toEqual(['m1']);
    await h.bridge.works.purge('p1', 'movie', 'm1', 'del-new');
    expect((await h.bridge.works.list('p1', 'movie', 'deleted')).map((w) => w.id)).toEqual(['m1']);
  });
});

// @vitest-environment node
import { mkdtemp, rm, symlink, unlink } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PNG } from 'pngjs';
import { createFileStore } from '../../electron/main/fileStore.ts';
import { documentNames } from '../core/platform/names.ts';
import { createBackup, inspectBackup, restoreBackup } from '../core/storage/backup.ts';
import { progressDocument, settingsDocument, type Profile } from '../core/storage/schemas.ts';
import { createBrowserBridge } from './browserBridge.ts';
import { createFakeIdb, stubFakeKeyRange } from './testing/fakeIndexedDb.ts';

// A family's backup from the desktop app, restored into an empty store of each kind, which is
// how it moves to a new computer or to a tablet.

const png = (marker: number) => {
  const image = new PNG({ width: 1, height: 1 });
  image.data[0] = marker;
  image.data[1] = 100;
  image.data[2] = 200;
  image.data[3] = 255;
  return new Uint8Array(PNG.sync.write(image));
};
const NOW = new Date(2026, 11, 22, 14, 5).getTime();
const PAINTED = Date.UTC(2026, 9, 1, 8, 30);
const ADA: Profile = { id: 'ada', avatarId: 'fox', colorId: 'sky', band: 'band-6-8', name: 'Ada' };
const BO: Profile = { id: 'bo', avatarId: 'owl', colorId: 'fern', band: 'band-3-5' };

const roots: string[] = [];
async function fileStore() {
  const root = await mkdtemp(path.join(os.tmpdir(), 'wkc-backup-'));
  roots.push(root);
  return createFileStore(root);
}

function browserStore() {
  stubFakeKeyRange();
  const fake = { navigator: { platform: 'iPad' }, crypto: globalThis.crypto, addEventListener: () => undefined };
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- test fake implements only the Window members browserBridge touches
  const window = fake as unknown as Window;
  return createBrowserBridge({ indexedDB: createFakeIdb().factory, window, appVersion: '0.4.0' });
}

afterEach(async () => {
  vi.unstubAllGlobals();
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true });
});

const settings = JSON.stringify({ ...settingsDocument.defaults(), muted: true });
const progress = JSON.stringify(progressDocument.defaults());
const journal = '{"version":1,"state":{"pages":["a"]}}';

async function seedFamily() {
  const store = await fileStore();
  await store.documents.write(documentNames.settings('ada'), settings);
  await store.documents.write(documentNames.progress('ada'), progress);
  await store.documents.write(documentNames.activity('ada', 'field-guide'), journal);
  await store.pictures.save('ada', { id: 'sun', png: png(1), thumbnail: png(2), updatedAt: PAINTED });
  await store.pictures.save('bo', { id: 'fish', png: png(3), thumbnail: png(4), updatedAt: PAINTED + 1 });
  await store.pictures.save('bo', { id: 'gone', png: png(5), thumbnail: png(6) });
  await store.pictures.trash('bo', 'gone');
  return store;
}

describe.each([
  ['a desktop app', fileStore],
  ['a tablet or browser', async () => browserStore()],
])('a backup restored into %s', (_label, open) => {
  it('holds every child, their data, and their pictures with their dates', async () => {
    const source = await seedFamily();
    const backup = await createBackup(source, { profiles: [ADA, BO], appVersion: '0.4.0', now: NOW });
    expect(backup).toMatchObject({ fileStem: 'Wild Kids backup 2026-12-22', leftOut: 0 });

    const target = await open();
    const result = await restoreBackup(target, backup.bytes, {
      profileCount: 0,
      addProfile: async (id, profile) => ({ ok: true, value: { ...profile, id } }),
    });
    expect(result).toMatchObject({ skipped: 0, failed: null });
    const [ada, bo] = result.added;
    if (ada === undefined || bo === undefined) throw new Error('Two children were expected.');
    expect(result.added).toEqual([
      { ...ADA, id: ada.id },
      { ...BO, id: bo.id },
    ]);
    expect(await target.documents.read(documentNames.settings(ada.id))).toBe(settings);
    expect(await target.documents.read(documentNames.progress(ada.id))).toBe(progress);
    expect(await target.documents.activities(ada.id)).toEqual(['field-guide']);
    expect(await target.documents.read(documentNames.activity(ada.id, 'field-guide'))).toBe(journal);
    expect(await target.documents.read(documentNames.settings(bo.id))).toBeNull();
    expect(await target.pictures.list(ada.id, 'gallery')).toEqual([{ id: 'sun', updatedAt: PAINTED }]);
    expect(await target.pictures.list(bo.id, 'gallery')).toEqual([{ id: 'fish', updatedAt: PAINTED + 1 }]);
    expect(await target.pictures.list(bo.id, 'trash')).toEqual([]);
    expect(await target.pictures.read(ada.id, 'sun', 'picture')).toEqual(png(1));
    expect(await target.pictures.read(ada.id, 'sun', 'thumbnail')).toEqual(png(2));
  });
});

describe('createBackup from damaged data', () => {
  it('uses the last good copy of a document, and counts what it cannot save', async () => {
    const source = await seedFamily();
    const damaged = {
      ...source,
      documents: {
        ...source.documents,
        read: async (name: Parameters<typeof source.documents.read>[0]) =>
          name === documentNames.settings('ada') ? '{' : source.documents.read(name),
      },
      pictures: {
        ...source.pictures,
        read: async (...args: Parameters<typeof source.pictures.read>) => {
          if (args[1] === 'fish') return source.pictures.read(args[0], 'missing', args[2]);
          return source.pictures.read(...args);
        },
      },
    };
    const backup = await createBackup(damaged, { profiles: [ADA, BO], appVersion: '0.4.0', now: NOW });
    expect(backup.leftOut).toBe(1);

    const written = new Map<string, string>();
    const saved: string[] = [];
    await restoreBackup(
      {
        documents: {
          write: async (name, text) => void written.set(name.split('/').at(-1) ?? '', text),
          removeProfile: async () => undefined,
        },
        pictures: {
          save: async (_profileId, input) => {
            saved.push(input.id ?? '');
            return { id: input.id ?? '', updatedAt: 0 };
          },
        },
        works: {
          save: async (_profileId, kind, input) => ({ id: input.id ?? '', kind, updatedAt: 0 }),
        },
      },
      backup.bytes,
      { profileCount: 0, addProfile: async (id, profile) => ({ ok: true, value: { ...profile, id } }) },
    );
    expect(written.get('settings')).toBe(settings);
    expect(saved).toEqual(['sun']);
  });
});

describe('a desktop backup with a link among the saved files', () => {
  it('leaves out what the link stands for and packs everything else', async () => {
    const source = await seedFamily();
    const root = roots.at(-1) ?? '';
    const thumbnail = path.join(root, 'profile', 'bo', 'pictures', 'fish.thumb.png');
    await unlink(thumbnail);
    await symlink(path.join(root, 'elsewhere.png'), thumbnail, 'file');
    const backup = await createBackup(source, { profiles: [ADA, BO], appVersion: '0.4.0', now: NOW });
    expect(backup.leftOut).toBe(1);
    expect((await inspectBackup(backup.bytes)).children.map((child) => child.pictures)).toEqual([1, 0]);
  });
});

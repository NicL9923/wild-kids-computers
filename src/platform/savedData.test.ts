// @vitest-environment node
import { cp, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { readdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import packageJson from '../../package.json' with { type: 'json' };
import { createFileStore } from '../../electron/main/fileStore.ts';
import { WORK_KINDS } from '../core/platform/names.ts';
import { requireDocumentName } from '../core/platform/validation.ts';
import { loadDocument } from '../core/storage/document.ts';
import { validateWork } from '../core/storage/works.ts';
import { allActivityModules } from '../registry/activities.ts';
import { specFor } from './testing/savedDocuments.ts';

const FIXTURES = path.join(import.meta.dirname, '../core/storage/fixtures');
/** When the 0.4.0 folder's picture was deleted. A later clock would age it out. */
const DELETED_AT = 1_797_900_000_000;
const versions = readdirSync(FIXTURES, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

const legacyActivitiesSchema = z.record(z.string(), z.unknown());
const legacyActivitySchema = z.looseObject({ missed: z.array(z.string()) });

/** What a saved document holds besides its version, which a migration raises. */
function savedValue(text: string, file: string): Record<string, unknown> {
  const { version, ...rest } = z.looseObject({ version: z.int() }).parse(JSON.parse(text));
  expect(version).toBeGreaterThan(0);
  // Progress v2 -> v3 turns legacy missed key strings into { key, missedOn: null, cleanDays: [] }.
  if (file.endsWith('/progress.json') && version < 3) {
    const parsedActivities = legacyActivitiesSchema.safeParse(rest.activities);
    if (parsedActivities.success) {
      const activities: Record<string, unknown> = {};
      for (const [id, entry] of Object.entries(parsedActivities.data)) {
        const parsedEntry = legacyActivitySchema.safeParse(entry);
        activities[id] = parsedEntry.success
          ? {
              ...parsedEntry.data,
              missed: parsedEntry.data.missed.map((key) => ({ key, missedOn: null, cleanDays: [] })),
            }
          : entry;
      }
      return { ...rest, activities };
    }
  }
  return rest;
}

const folders: string[] = [];
afterEach(async () => {
  await Promise.all(folders.splice(0).map((folder) => rm(folder, { recursive: true, force: true })));
});

/** A copy of one release's data folder, since reading may write. */
async function install(version: string) {
  const data = await mkdtemp(path.join(os.tmpdir(), 'wkc-saved-'));
  folders.push(data);
  await cp(path.join(FIXTURES, version), data, { recursive: true });
  const files = (await readdir(data, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(data, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
    .toSorted();
  return { data, files, store: createFileStore(data, { now: () => DELETED_AT }) };
}

describe('saved data from earlier releases', () => {
  it('has a folder for every release so far', () => {
    expect(versions).toEqual(expect.arrayContaining(['0.1.0', '0.2.0', '0.3.0', '0.4.0', '0.5.0', '0.6.0']));
  });

  it('holds every kind of document in the folder of the version in package.json', async () => {
    const { files } = await install(packageJson.version);
    const saved = new Set(files.map((file) => file.replace(/^profile\/[^/]+\//, '')));
    const withState = allActivityModules.flatMap(({ definition }) =>
      definition.state === undefined ? [] : [definition.id],
    );
    expect(withState.length).toBeGreaterThan(0);
    expect([...saved]).toEqual(
      expect.arrayContaining([
        'app.json',
        'profiles.json',
        'settings.json',
        'progress.json',
        'play.json',
        'activity/field-guide.json',
        ...withState.map((id) => `activity/${id}.json`),
      ]),
    );
  });

  it('holds every kind of saved work, in every place, in the folder of the version in package.json', async () => {
    const { store } = await install(packageJson.version);
    for (const profileId of await store.works.profiles()) {
      for (const kind of WORK_KINDS) {
        for (const place of ['saved', 'trash', 'deleted'] as const) {
          const { items, unreadable } = await store.works.list(profileId, kind, place);
          expect({ kind, place, found: items.length, unreadable }).toEqual({ kind, place, found: 1, unreadable: 0 });
        }
      }
    }
    expect(await store.works.profiles()).toHaveLength(1);
  });

  describe.each(versions)('%s', (version) => {
    it('opens every document with nothing lost and nothing set aside', async () => {
      const { data, files, store } = await install(version);
      const documents = files.filter((file) => file.endsWith('.json') && !file.includes('/works/'));
      expect(documents.length).toBeGreaterThanOrEqual(6);
      for (const file of documents) {
        const name = requireDocumentName(file.slice(0, -'.json'.length));
        const saved = savedValue(await readFile(path.join(data, file), 'utf8'), file);
        const loaded = await loadDocument(store.documents, name, specFor(name));
        // A migration may add to a document. What was saved must still be there.
        expect(['loaded', 'migrated'], file).toContain(loaded.status);
        expect(loaded, file).toMatchObject({ value: saved });
      }
      expect((await readdir(data, { recursive: true })).filter((file) => /corrupt|newer|replaced/.test(file))).toEqual(
        [],
      );
    });

    it('opens every saved work whole', async () => {
      const { data, files, store } = await install(version);
      const saved = files.filter((file) => file.includes('/works/') && file.endsWith('/data.json'));
      let opened = 0;
      for (const profileId of await store.works.profiles()) {
        for (const kind of WORK_KINDS) {
          // Restoring moves a work to the saved ones, so those are counted first.
          for (const place of ['saved', 'trash', 'deleted'] as const) {
            for (const { id } of (await store.works.list(profileId, kind, place)).items) {
              if (place !== 'saved') await store.works.restore(profileId, kind, id);
              const assets = await store.works.listAssets(profileId, kind, id);
              expect(validateWork(kind, await store.works.readData(profileId, kind, id), assets)).toMatchObject({
                ok: true,
              });
              for (const asset of assets) {
                expect((await store.works.readAsset(profileId, kind, id, asset)).length).toBeGreaterThan(0);
              }
              expect((await store.works.readThumbnail(profileId, kind, id)).length).toBeGreaterThan(0);
              opened += 1;
            }
          }
        }
      }
      expect(opened).toBe(saved.length);
      expect((await readdir(data, { recursive: true })).filter((file) => /corrupt|newer/.test(file))).toEqual([]);
    });

    it('lists every picture where it was, and reads the gallery ones', async () => {
      const { data, files, store } = await install(version);
      const pictures = files.flatMap((file) => {
        const found = /^profile\/([^/]+)\/pictures\/(?:(trash|deleted)\/)?([^/.]+)(\.thumb)?\.png$/.exec(file);
        const [, profileId = '', folder, id = '', thumbnail] = found ?? [];
        const place = folder === 'trash' || folder === 'deleted' ? folder : 'gallery';
        const kind = thumbnail === undefined ? ('picture' as const) : ('thumbnail' as const);
        return found === null ? [] : [{ file, profileId, place, id, kind } as const];
      });
      expect(pictures.length).toBeGreaterThanOrEqual(4);
      expect(pictures.length).toBe(files.filter((file) => file.includes('/pictures/') && file.endsWith('.png')).length);
      for (const { file, profileId, place, id } of pictures) {
        const listed = await store.pictures.list(profileId, place);
        expect(
          listed.map((picture) => picture.id),
          file,
        ).toContain(id);
      }
      for (const { file, profileId, id, kind } of pictures.filter((picture) => picture.place === 'gallery')) {
        const bytes = await store.pictures.read(profileId, id, kind);
        expect(Buffer.from(bytes).equals(await readFile(path.join(data, file))), file).toBe(true);
      }
    });
  });
});

// @vitest-environment node
import { cp, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { readdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import packageJson from '../../package.json' with { type: 'json' };
import { createFileStore } from '../../electron/main/fileStore.ts';
import { journalDocument } from '../core/curriculum/journal.ts';
import type { DocumentName } from '../core/platform/names.ts';
import { requireDocumentName } from '../core/platform/validation.ts';
import { loadDocument, type DocumentSpec } from '../core/storage/document.ts';
import {
  activityStateDocument,
  appDocument,
  playDocument,
  profilesDocument,
  progressDocument,
  settingsDocument,
} from '../core/storage/schemas.ts';
import { activityById, allActivityModules } from '../registry/activities.ts';

const FIXTURES = path.join(import.meta.dirname, '../core/storage/fixtures');
/** When the 0.4.0 folder's picture was deleted. A later clock would age it out. */
const DELETED_AT = 1_797_900_000_000;
const versions = readdirSync(FIXTURES, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

/** The schema the app reads this document with today. */
function specFor(name: DocumentName): DocumentSpec<unknown> {
  if (name === 'app') return appDocument;
  if (name === 'profiles') return profilesDocument;
  if (name.endsWith('/settings')) return settingsDocument;
  if (name.endsWith('/progress')) return progressDocument;
  if (name.endsWith('/play')) return playDocument;
  const activity = name.split('/')[3] ?? '';
  if (activity === 'field-guide') return journalDocument;
  const state = activityById(activity)?.state;
  if (state === undefined) throw new Error(`Nothing reads the saved state of "${activity}" any more.`);
  return activityStateDocument(state);
}

/** What a saved document holds besides its version, which a migration raises. */
function savedValue(text: string): Record<string, unknown> {
  const { version, ...rest } = z.looseObject({ version: z.int() }).parse(JSON.parse(text));
  expect(version).toBeGreaterThan(0);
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
    expect(versions).toEqual(expect.arrayContaining(['0.1.0', '0.2.0', '0.3.0', '0.4.0']));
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

  describe.each(versions)('%s', (version) => {
    it('opens every document with nothing lost and nothing set aside', async () => {
      const { data, files, store } = await install(version);
      const documents = files.filter((file) => file.endsWith('.json'));
      expect(documents.length).toBeGreaterThanOrEqual(6);
      for (const file of documents) {
        const name = requireDocumentName(file.slice(0, -'.json'.length));
        const saved = savedValue(await readFile(path.join(data, file), 'utf8'));
        const loaded = await loadDocument(store.documents, name, specFor(name));
        // A migration may add to a document. What was saved must still be there.
        expect(['loaded', 'migrated'], file).toContain(loaded.status);
        expect(loaded, file).toMatchObject({ value: saved });
      }
      expect((await readdir(data, { recursive: true })).filter((file) => /corrupt|newer|replaced/.test(file))).toEqual(
        [],
      );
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
      expect(pictures.length).toBe(files.filter((file) => file.endsWith('.png')).length);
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

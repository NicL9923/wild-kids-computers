import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { BridgeError, type DocumentStore } from '../platform/bridge.ts';
import { MAX_DOCUMENT_BYTES } from '../platform/limits.ts';
import type { DocumentName } from '../platform/names.ts';
import { defineDocument, loadDocument, parseDocument, saveDocument } from './document.ts';
import { appDocument, profilesDocument, progressDocument } from './schemas.ts';
import { requireDocumentVersion } from '../platform/validation.ts';

const NAME: DocumentName = 'app';

/**
 * A test-only document at version 2 with a real chain from version 0. Version 0 stored `name`,
 * version 1 renamed it to `title`, and version 2 added `tags`. The migrations depend on running
 * in order: the second one reads the field the first one wrote.
 */
const v2Schema = z.object({ version: z.literal(2), title: z.string(), tags: z.array(z.string()) });
const chainDocument = defineDocument<z.infer<typeof v2Schema>>({
  version: 2,
  schema: v2Schema,
  migrations: {
    0: ({ name, ...rest }) => ({ ...rest, title: name }),
    1: (document) => ({ ...document, tags: [String(document.title).toLowerCase()] }),
  },
  defaults: () => ({ version: 2, title: '', tags: [] }),
});

const validApp = JSON.stringify(appDocument.defaults());

describe('parseDocument', () => {
  it('accepts a current, valid document without migrating it', () => {
    expect(parseDocument(validApp, appDocument)).toEqual({ ok: true, value: appDocument.defaults(), migrated: false });
  });

  it('migrates a version 0 fixture through every step in order', () => {
    const result = parseDocument(JSON.stringify({ version: 0, name: 'Meadow' }), chainDocument);
    expect(result).toEqual({ ok: true, value: { version: 2, title: 'Meadow', tags: ['meadow'] }, migrated: true });
  });

  it('starts the chain at the saved version', () => {
    const result = parseDocument(JSON.stringify({ version: 1, title: 'Pond' }), chainDocument);
    expect(result).toEqual({ ok: true, value: { version: 2, title: 'Pond', tags: ['pond'] }, migrated: true });
  });

  it('sets the version after each step, whatever the migration returned', () => {
    const spec = defineDocument({
      ...chainDocument,
      migrations: { ...chainDocument.migrations, 0: ({ name }) => ({ version: 0, title: name }) },
    });
    expect(parseDocument(JSON.stringify({ version: 0, name: 'Hill' }), spec)).toMatchObject({ ok: true });
  });

  // The detail is what a developer reads in the load result, so each case pins it.
  it.each([
    ['invalid JSON', '{"version":1,', 'invalid-json', 'JSON'],
    ['null', 'null', 'not-an-object', 'expected an object, got null'],
    ['an array', '[1]', 'not-an-object', 'expected an object, got an array'],
    ['a number', '42', 'not-an-object', 'expected an object, got number'],
    ['a missing version', '{"kioskLock":false}', 'bad-version', 'version is undefined'],
    ['a string version', '{"version":"1"}', 'bad-version', 'version is the string "1"'],
    ['a fractional version', '{"version":1.5}', 'bad-version', 'version is number'],
    ['a negative version', '{"version":-1}', 'bad-version', 'version is number'],
    ['an unsafe integer version', '{"version":9007199254740993}', 'bad-version', 'version is number'],
    ['an unknown future version', '{"version":3}', 'future-version', 'version 3 is newer than 2'],
    ['a version with no migration', '{"version":0}', 'no-migration', 'no migration from version 0'],
    [
      'a wrong field type',
      JSON.stringify({ ...appDocument.defaults(), kioskLock: 'yes' }),
      'invalid',
      'kioskLock: Invalid input: expected boolean, received string',
    ],
    [
      'two bad fields',
      JSON.stringify({ ...appDocument.defaults(), kioskLock: 1, firstLaunchDone: 2 }),
      'invalid',
      'firstLaunchDone: Invalid input: expected boolean, received number; kioskLock: Invalid input: expected boolean, received number',
    ],
  ])('rejects %s', (_label, text, reason, detail) => {
    const parsed = parseDocument(text, appDocument);
    expect(parsed.ok).toBe(false);
    if (parsed.ok) throw new Error('expected failure');
    expect(parsed.reason).toBe(reason);
    expect(parsed.detail).toContain(detail);
  });

  it('labels a failure of the whole document as the root', () => {
    const spec = defineDocument({
      ...appDocument,
      schema: appDocument.schema.refine((app) => !app.kioskLock || app.firstLaunchDone, 'lock needs setup'),
    });
    const text = JSON.stringify({ ...appDocument.defaults(), kioskLock: true });
    expect(parseDocument(text, spec)).toEqual({ ok: false, reason: 'invalid', detail: '(root): lock needs setup' });
  });

  it('names the failing field', () => {
    const text = JSON.stringify({ ...appDocument.defaults(), kioskLock: 'yes' });
    const parsed = parseDocument(text, appDocument);
    expect(parsed.ok).toBe(false);
    if (parsed.ok) throw new Error('expected invalid');
    expect(parsed.detail).toContain('kioskLock');
  });

  it('reports a migration that throws', () => {
    const spec = defineDocument({
      ...chainDocument,
      migrations: {
        0: () => {
          throw new Error('broken step');
        },
      },
    });
    expect(parseDocument('{"version":0}', spec)).toEqual({
      ok: false,
      reason: 'migration-failed',
      detail: 'migration from version 0 threw: broken step',
    });
  });

  it('measures size in UTF-8 bytes on both sides of the cap', () => {
    const base = validApp.slice(0, -1);
    const padTo = (bytes: number) => `${base},"pad":"${'x'.repeat(bytes - base.length - 10)}"}`;
    expect(new TextEncoder().encode(padTo(MAX_DOCUMENT_BYTES)).length).toBe(MAX_DOCUMENT_BYTES);
    expect(parseDocument(padTo(MAX_DOCUMENT_BYTES), appDocument)).toMatchObject({ ok: true });
    expect(parseDocument(padTo(MAX_DOCUMENT_BYTES + 1), appDocument)).toEqual({
      ok: false,
      reason: 'too-large',
      detail: `${MAX_DOCUMENT_BYTES + 1} bytes is over ${MAX_DOCUMENT_BYTES}`,
    });
    // Two bytes per character: under the cap in characters, over it in bytes.
    const wide = `${base},"pad":"${'é'.repeat(MAX_DOCUMENT_BYTES / 2)}"}`;
    expect(wide.length).toBeLessThan(MAX_DOCUMENT_BYTES);
    expect(parseDocument(wide, appDocument)).toMatchObject({ ok: false, reason: 'too-large' });
  });
});

/** An in-memory document store. Anything a test did not set up reads as missing. */
function memoryStore(
  initial: Partial<Record<DocumentName, string>> = {},
  copies: Partial<Record<DocumentName, string>> = {},
) {
  const entries = Object.entries(initial).filter((entry): entry is [string, string] => entry[1] !== undefined);
  const files = new Map<string, string>(entries);
  const setAside: string[] = [];
  const newer: Array<number | undefined> = [];
  const backups = new Map<string, string>(
    Object.entries(copies).filter((entry): entry is [string, string] => entry[1] !== undefined),
  );
  const store: Pick<DocumentStore, 'read' | 'readBackup' | 'setAside' | 'write'> = {
    read: async (name) => files.get(name) ?? null,
    readBackup: async (name) => backups.get(name) ?? null,
    write: async (name, text) => {
      files.set(name, text);
      backups.set(name, text);
    },
    setAside: async (name, newerVersion) => {
      setAside.push(name);
      newer.push(newerVersion);
      return files.delete(name);
    },
  };
  return { store, files, setAside, newer };
}

const ADA = { id: 'ada', avatarId: 'fox', colorId: 'sky', band: 'band-6-8', name: 'Ada' } as const;
const BO = { id: 'bo', avatarId: 'owl', colorId: 'fern', band: 'band-3-5' } as const;
const list = (...profiles: unknown[]) => JSON.stringify({ version: 1, profiles });

const loadProfiles = (store: ReturnType<typeof memoryStore>['store']) =>
  loadDocument(store, 'profiles', profilesDocument);

describe('loadDocument with a last good copy', () => {
  it('brings the copy back when the file is damaged', async () => {
    const { store } = memoryStore({ profiles: '{"version":1,"prof' }, { profiles: list(ADA, BO) });
    expect(await loadProfiles(store)).toMatchObject({ status: 'restored', value: { profiles: [ADA, BO] } });
  });

  it('brings the copy back when the file is gone, except one an adult may delete', async () => {
    const app = JSON.stringify({ ...appDocument.defaults(), firstLaunchDone: true });
    const { store } = memoryStore({}, { profiles: list(ADA), app });
    expect(await loadProfiles(store)).toMatchObject({ status: 'restored', value: { profiles: [ADA] } });
    expect(await loadDocument(store, NAME, appDocument)).toEqual({ value: appDocument.defaults(), status: 'missing' });
  });

  it('keeps every good profile and takes a damaged one from the copy', async () => {
    const renamed = { ...ADA, name: 'Ada Lou' };
    const { store, setAside } = memoryStore(
      { profiles: list(renamed, { ...BO, band: 'band-99' }, { nonsense: true }) },
      { profiles: list(ADA, BO) },
    );
    expect(await loadProfiles(store)).toMatchObject({ status: 'restored', value: { profiles: [renamed, BO] } });
    expect(setAside).toEqual(['profiles']);
  });

  it('keeps the good profiles when there is no copy, and drops a repeated id', async () => {
    const { store } = memoryStore({ profiles: list(ADA, { ...BO, avatarId: '../x' }, ADA) });
    expect(await loadProfiles(store)).toMatchObject({ status: 'restored', value: { profiles: [ADA] } });
  });

  it('sets a newer file aside as newer, with its version', async () => {
    const { store, newer } = memoryStore({ profiles: '{"version":7,"profiles":[]}' }, { profiles: list(ADA) });
    expect(await loadProfiles(store)).toMatchObject({ status: 'restored', value: { profiles: [ADA] } });
    expect(newer).toEqual([7]);
  });

  it('is unreadable, so nothing is saved over it, when the copy cannot be read', async () => {
    const { store } = memoryStore({ profiles: '{' });
    store.readBackup = async () => {
      throw new BridgeError('io', 'disk busy');
    };
    expect(await loadProfiles(store)).toMatchObject({ status: 'unreadable' });
    expect(await loadProfiles(store)).toMatchObject({ status: 'unreadable' });
  });
});

describe('loadDocument', () => {
  it('returns defaults for a document that was never saved and moves nothing', async () => {
    const { store, setAside } = memoryStore();
    expect(await loadDocument(store, NAME, appDocument)).toEqual({ value: appDocument.defaults(), status: 'missing' });
    expect(setAside).toEqual([]);
  });

  it('returns a valid document as saved', async () => {
    const saved = { ...appDocument.defaults(), kioskLock: true };
    const { store } = memoryStore({ app: JSON.stringify(saved) });
    expect(await loadDocument(store, NAME, appDocument)).toEqual({ value: saved, status: 'loaded' });
  });

  it('reports a migrated document so the caller can save the new version', async () => {
    const { store } = memoryStore({ app: JSON.stringify({ version: 0, name: 'Fern' }) });
    expect(await loadDocument(store, NAME, chainDocument)).toMatchObject({ status: 'migrated' });
  });

  it.each([
    ['invalid JSON', '{', 'invalid-json'],
    ['an unknown future version', '{"version":9}', 'future-version'],
    ['a wrong type', JSON.stringify({ ...appDocument.defaults(), parentPin: 'abc' }), 'invalid'],
  ])('sets aside %s and returns defaults', async (_label, text, reason) => {
    const { store, files, setAside } = memoryStore({ app: text });
    const result = await loadDocument(store, NAME, appDocument);
    expect(result.value).toEqual(appDocument.defaults());
    expect(result.status).toBe('reset');
    expect(result.problem).toMatch(new RegExp(`^${reason}:`));
    expect(setAside).toEqual([NAME]);
    expect(files.has(NAME)).toBe(false);
  });

  it('sets aside a document the platform refuses to read because it is too large', async () => {
    const { store, setAside } = memoryStore();
    store.read = async () => {
      throw new BridgeError('too-large', 'over the cap');
    };
    expect(await loadDocument(store, NAME, appDocument)).toMatchObject({
      status: 'reset',
      problem: 'too-large: over the cap',
    });
    expect(setAside).toEqual([NAME]);
  });

  it('leaves an unreadable document in place, because the data may be fine', async () => {
    const { store, setAside } = memoryStore();
    store.read = async () => {
      throw new BridgeError('io', 'disk busy');
    };
    expect(await loadDocument(store, NAME, appDocument)).toEqual({
      value: appDocument.defaults(),
      status: 'unreadable',
      problem: 'disk busy',
    });
    expect(setAside).toEqual([]);
  });

  it('counts a bad document it could not set aside as unreadable, so no save replaces it', async () => {
    const { store, files } = memoryStore({ app: '{' });
    store.setAside = async () => {
      throw new BridgeError('io', 'read-only disk');
    };
    const loaded = await loadDocument(store, NAME, appDocument);
    expect(loaded.value).toEqual(appDocument.defaults());
    expect(loaded.status).toBe('unreadable');
    expect(loaded.problem).toMatch(/^invalid-json: .*; not set aside: read-only disk$/);
    expect(files.get(NAME)).toBe('{');
  });
});

describe('saveDocument', () => {
  it('writes JSON that loads back to the same value', async () => {
    const { store } = memoryStore();
    const value = { ...appDocument.defaults(), firstLaunchDone: true };
    await saveDocument(store, NAME, appDocument, value);
    expect(await loadDocument(store, NAME, appDocument)).toEqual({ value, status: 'loaded' });
  });

  it('refuses a value the next load would reject, and writes nothing', async () => {
    const { store, files } = memoryStore();
    const bad = { ...appDocument.defaults(), lastActiveProfileId: '../escape' };
    await expect(saveDocument(store, NAME, appDocument, bad)).rejects.toThrow(/lastActiveProfileId/);
    expect(files.size).toBe(0);
  });
});

describe('loadDocument with a hostile value', () => {
  it('sets aside a practice date that would make date parsing throw', async () => {
    const text = JSON.stringify({
      version: 2,
      activities: { 'find-the-key': { recentRounds: [], daysPracticed: ['x2026-11-13'] } },
    });
    const { store, setAside } = memoryStore({ 'profile/p1/progress': text });
    expect(await loadDocument(store, 'profile/p1/progress', progressDocument)).toMatchObject({ status: 'reset' });
    expect(setAside).toEqual(['profile/p1/progress']);
  });
});

// A damaged file can hold any number, and every platform call refuses a version past its limit.
// The file must still be set aside, or it stays unreadable on every start.
describe('a saved version past what the platform accepts', () => {
  it('is set aside as corrupt, and the last good copy comes back', async () => {
    const asides: Array<number | undefined> = [];
    const store: Pick<DocumentStore, 'read' | 'readBackup' | 'setAside'> = {
      read: async () => JSON.stringify({ ...appDocument.defaults(), version: 20_261_222 }),
      readBackup: async () => JSON.stringify({ ...appDocument.defaults(), kioskLock: true }),
      setAside: async (_name, newerVersion) => {
        asides.push(requireDocumentVersion(newerVersion));
        return true;
      },
    };
    const result = await loadDocument(store, NAME, appDocument);
    expect(result).toMatchObject({ status: 'restored', value: { kioskLock: true } });
    expect(asides).toEqual([undefined]);
  });
});

import { lstat, mkdir, mkdtemp, readdir, readFile, rm, symlink, utimes, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BridgeError } from '../../src/core/platform/bridge.ts';
import { MAX_DOCUMENT_BYTES, MAX_PICTURE_BYTES, MAX_THUMBNAIL_BYTES } from '../../src/core/platform/limits.ts';
import type { DocumentName } from '../../src/core/platform/names.ts';
import { createFileStore } from './fileStore.ts';

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const png = (marker: number) => Uint8Array.from([...SIGNATURE, marker]);

let root: string;
let clock: number;
let ids: string[];

function store() {
  return createFileStore(root, {
    now: () => clock,
    newId: () => {
      const id = ids.shift();
      if (id === undefined) throw new Error('The test ran out of ids.');
      return id;
    },
  });
}

async function rejection(pending: Promise<unknown>): Promise<{ code: string; message: string }> {
  try {
    await pending;
  } catch (error) {
    if (error instanceof BridgeError) return { code: error.code, message: error.message };
    throw error;
  }
  throw new Error('Expected a BridgeError, but the call succeeded.');
}

beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), 'wkc-store-'));
  clock = Date.UTC(2026, 10, 13, 20, 15);
  ids = ['pic-a', 'pic-b', 'pic-c'];
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('documents', () => {
  it('reads null for a document never written, then reads back what was written', async () => {
    const { documents } = store();
    expect(await documents.read('profile/p1/settings')).toBeNull();
    await documents.write('profile/p1/settings', '{"version":1}');
    expect(await documents.read('profile/p1/settings')).toBe('{"version":1}');
    expect(await readFile(path.join(root, 'profile', 'p1', 'settings.json'), 'utf8')).toBe('{"version":1}');
  });

  it('leaves no temporary file behind', async () => {
    const { documents } = store();
    await documents.write('app', '{}');
    expect((await readdir(root)).toSorted()).toEqual(['app.json', 'app.json.last-good']);
  });

  it('keeps two writes to one document in call order', async () => {
    const { documents } = store();
    const writes = ['1', '2', '3'].map((text) => documents.write('app', text));
    await Promise.all(writes);
    expect(await documents.read('app')).toBe('3');
  });

  it('reads a document only after the writes called before the read have landed', async () => {
    const { documents } = store();
    await documents.write('profile/p1/settings', 'old');
    // The renderer may read again while a write it gave up waiting for is still committing. The
    // read must not bring back the older text.
    const writing = documents.write('profile/p1/settings', 'new');
    const reading = documents.read('profile/p1/settings');
    expect(await reading).toBe('new');
    await writing;
  });

  // Each name fits the DocumentName type, so only the runtime check stops it.
  it.each<[string, DocumentName]>([
    ['a parent segment as the profile', 'profile/../settings'],
    ['traversal in the activity id', 'profile/p1/activity/../../app'],
    ['a profile id with a space', 'profile/a b/progress'],
  ])('rejects %s', async (_label, name) => {
    const { documents } = store();
    expect(await rejection(documents.read(name))).toMatchObject({ code: 'invalid-argument' });
    expect(await rejection(documents.write(name, '{}'))).toMatchObject({ code: 'invalid-argument' });
    expect(await readdir(root)).toEqual([]);
  });

  it('accepts a document of exactly the cap and rejects one byte more', async () => {
    const { documents } = store();
    await documents.write('app', 'x'.repeat(MAX_DOCUMENT_BYTES));
    expect(await rejection(documents.write('app', 'é'.repeat(MAX_DOCUMENT_BYTES / 2) + 'x'))).toMatchObject({
      code: 'too-large',
    });
  });

  it('refuses to read a document that grew past the cap on disk', async () => {
    await writeFile(path.join(root, 'app.json'), 'x'.repeat(MAX_DOCUMENT_BYTES + 1));
    expect(await rejection(store().documents.read('app'))).toMatchObject({ code: 'too-large' });
  });

  it('sets a document aside under a stamped name, and again without overwriting the first', async () => {
    const { documents } = store();
    await documents.write('profile/p1/progress', 'bad one');
    expect(await documents.setAside('profile/p1/progress')).toBe(true);
    await documents.write('profile/p1/progress', 'bad two');
    expect(await documents.setAside('profile/p1/progress')).toBe(true);
    expect(await documents.read('profile/p1/progress')).toBeNull();
    const dir = path.join(root, 'profile', 'p1');
    expect((await readdir(dir)).toSorted()).toEqual([
      'progress.json.corrupt-20261113T201500000Z',
      'progress.json.corrupt-20261113T201500000Z-1',
      'progress.json.last-good',
    ]);
    expect(await readFile(path.join(dir, 'progress.json.corrupt-20261113T201500000Z'), 'utf8')).toBe('bad one');
  });

  it('reports false when there is nothing to set aside', async () => {
    expect(await store().documents.setAside('app')).toBe(false);
  });

  it('removes all of one profile and nothing of another', async () => {
    const { documents, pictures } = store();
    await documents.write('profile/p1/settings', '{}');
    await documents.write('profile/p1/activity/find-the-key', '{}');
    await pictures.save('p1', { png: png(1), thumbnail: png(2) });
    await documents.write('profile/p2/settings', '{}');
    await documents.removeProfile('p1');
    expect(await readdir(path.join(root, 'profile'))).toEqual(['p2']);
    await documents.removeProfile('p1');
  });

  it('removes a profile from a store with nothing saved yet', async () => {
    await expect(store().documents.removeProfile('p1')).resolves.toBeUndefined();
  });

  it('rejects an unsafe profile id for removal', async () => {
    expect(await rejection(store().documents.removeProfile('..'))).toMatchObject({ code: 'invalid-argument' });
  });

  it('serializes removeProfile against concurrent document and picture operations on the same profile', async () => {
    const { documents, pictures } = store();
    await Promise.all([
      documents.write('profile/p1/settings', 'before'),
      pictures.save('p1', { id: 'pic-a', png: png(1), thumbnail: png(2) }),
      documents.removeProfile('p1'),
      documents.write('profile/p1/settings', 'after'),
      documents.write('profile/p10/settings', 'keep'),
    ]);
    expect(await documents.read('profile/p1/settings')).toBe('after');
    expect(await pictures.list('p1', 'gallery')).toEqual([]);
    expect(await documents.read('profile/p10/settings')).toBe('keep');
  });
});

describe('pictures', () => {
  it('saves a new picture with its thumbnail and reads both back', async () => {
    const { pictures } = store();
    const saved = await pictures.save('p1', { png: png(1), thumbnail: png(2) });
    expect(saved.id).toBe('pic-a');
    expect(await pictures.read('p1', 'pic-a', 'picture')).toEqual(png(1));
    expect(await pictures.read('p1', 'pic-a', 'thumbnail')).toEqual(png(2));
    expect(await pictures.list('p1', 'gallery')).toEqual([saved]);
  });

  it('overwrites a picture saved again under its id', async () => {
    const { pictures } = store();
    await pictures.save('p1', { png: png(1), thumbnail: png(2) });
    await pictures.save('p1', { id: 'pic-a', png: png(3), thumbnail: png(4) });
    expect(await pictures.read('p1', 'pic-a', 'picture')).toEqual(png(3));
    expect((await pictures.list('p1', 'gallery')).map((p) => p.id)).toEqual(['pic-a']);
  });

  it('creates a picture under an id the renderer chose, and a second save under it overwrites', async () => {
    const { pictures } = store();
    expect(await pictures.save('p1', { id: 'chosen', png: png(1), thumbnail: png(2) })).toMatchObject({ id: 'chosen' });
    await pictures.save('p1', { id: 'chosen', png: png(3), thumbnail: png(4) });
    expect((await pictures.list('p1', 'gallery')).map((p) => p.id)).toEqual(['chosen']);
    expect(await pictures.read('p1', 'chosen', 'picture')).toEqual(png(3));
  });

  it('refuses to save under the id of a picture in the trash', async () => {
    const { pictures } = store();
    await pictures.save('p1', { png: png(1), thumbnail: png(2) });
    await pictures.trash('p1', 'pic-a');
    expect(await rejection(pictures.save('p1', { id: 'pic-a', png: png(3), thumbnail: png(3) }))).toEqual({
      code: 'not-found',
      message: 'Picture pic-a is in the trash.',
    });
    expect(await pictures.list('p1', 'gallery')).toEqual([]);
    expect(await pictures.read('p1', 'pic-a', 'picture')).toEqual(png(1));
  });

  it.each([
    ['a picture that is not a PNG', { png: Uint8Array.from([1, 2, 3]), thumbnail: png(1) }, 'invalid-argument'],
    ['a thumbnail that is not a PNG', { png: png(1), thumbnail: new Uint8Array(0) }, 'invalid-argument'],
    [
      'a thumbnail over the cap',
      { png: png(1), thumbnail: Uint8Array.from({ length: MAX_THUMBNAIL_BYTES + 1 }, (_, i) => SIGNATURE[i] ?? 0) },
      'too-large',
    ],
  ])('rejects %s', async (_label, input, code) => {
    const { pictures } = store();
    expect(await rejection(pictures.save('p1', input))).toMatchObject({ code });
    expect(await pictures.list('p1', 'gallery')).toEqual([]);
  });

  it('lists newest first and ignores thumbnails, temporary files, and stray names', async () => {
    const { pictures } = store();
    await pictures.save('p1', { png: png(1), thumbnail: png(1) });
    await pictures.save('p1', { png: png(2), thumbnail: png(2) });
    const dir = path.join(root, 'profile', 'p1', 'pictures');
    await utimes(path.join(dir, 'pic-a.png'), new Date(1_000), new Date(1_000));
    await utimes(path.join(dir, 'pic-b.png'), new Date(2_000), new Date(2_000));
    await writeFile(path.join(dir, 'pic-c.png.1234.tmp'), 'partial');
    await writeFile(path.join(dir, 'Bad Name.png'), 'x');
    expect(await pictures.list('p1', 'gallery')).toEqual([
      { id: 'pic-b', updatedAt: 2_000 },
      { id: 'pic-a', updatedAt: 1_000 },
    ]);
  });

  it('lists nothing for a profile with no pictures', async () => {
    expect(await store().pictures.list('nobody', 'trash')).toEqual([]);
  });

  it('copies a picture under a new id', async () => {
    const { pictures } = store();
    await pictures.save('p1', { png: png(1), thumbnail: png(2) });
    const copy = await pictures.copy('p1', 'pic-a');
    expect(copy.id).toBe('pic-b');
    expect(await pictures.read('p1', 'pic-b', 'picture')).toEqual(png(1));
    expect(await pictures.read('p1', 'pic-b', 'thumbnail')).toEqual(png(2));
  });

  it('moves a picture to the trash and restores it with its thumbnail', async () => {
    const { pictures } = store();
    await pictures.save('p1', { png: png(1), thumbnail: png(2) });
    await pictures.trash('p1', 'pic-a');
    expect(await pictures.list('p1', 'gallery')).toEqual([]);
    expect((await pictures.list('p1', 'trash')).map((p) => p.id)).toEqual(['pic-a']);
    expect(await pictures.read('p1', 'pic-a', 'thumbnail')).toEqual(png(2));
    const restored = await pictures.restore('p1', 'pic-a');
    expect(restored.id).toBe('pic-a');
    expect(await pictures.list('p1', 'trash')).toEqual([]);
    expect(await pictures.read('p1', 'pic-a', 'thumbnail')).toEqual(png(2));
  });

  it('purges only from the trash', async () => {
    const { pictures } = store();
    await pictures.save('p1', { png: png(1), thumbnail: png(2) });
    expect(await rejection(pictures.purge('p1', 'pic-a'))).toMatchObject({ code: 'not-found' });
    await pictures.trash('p1', 'pic-a');
    await pictures.purge('p1', 'pic-a');
    expect(await readdir(path.join(root, 'profile', 'p1', 'pictures', 'trash'))).toEqual([]);
    expect((await pictures.list('p1', 'deleted')).map((p) => p.id)).toEqual(['pic-a']);
  });

  it.each([
    ['restore a picture that is not in the trash', 'restore'],
    ['trash a picture that is not in the gallery', 'trash'],
    ['copy a picture that does not exist', 'copy'],
  ] as const)('refuses to %s', async (_label, action) => {
    const { pictures } = store();
    const failed = await rejection(pictures[action]('p1', 'ghost'));
    expect(failed.code).toBe('not-found');
    expect(failed.message).toContain('ghost');
  });

  it('cannot restore twice', async () => {
    const { pictures } = store();
    await pictures.save('p1', { png: png(1), thumbnail: png(1) });
    await pictures.trash('p1', 'pic-a');
    await pictures.restore('p1', 'pic-a');
    expect(await rejection(pictures.restore('p1', 'pic-a'))).toMatchObject({ code: 'not-found' });
  });

  it.each([
    ['profile id', () => store().pictures.list('../p1', 'gallery')],
    ['picture id', () => store().pictures.read('p1', '../../app', 'picture')],
  ])('rejects an unsafe %s', async (_label, call) => {
    expect(await rejection(call())).toMatchObject({ code: 'invalid-argument' });
  });

  it('still lists a picture whose thumbnail went missing', async () => {
    const { pictures } = store();
    await pictures.save('p1', { png: png(1), thumbnail: png(1) });
    await rm(path.join(root, 'profile', 'p1', 'pictures', 'pic-a.thumb.png'));
    await pictures.trash('p1', 'pic-a');
    expect((await pictures.list('p1', 'trash')).map((p) => p.id)).toEqual(['pic-a']);
  });

  // A gallery file that grew or was replaced on disk must not cost a huge allocation in the main
  // process and again in the renderer, and must not reach the renderer as a picture.
  it.each([
    ['a picture over its cap', 'pic-a.png', MAX_PICTURE_BYTES + 1, 'picture', 'too-large'],
    ['a thumbnail over its cap', 'pic-a.thumb.png', MAX_THUMBNAIL_BYTES + 1, 'thumbnail', 'too-large'],
    ['a picture that is not a PNG', 'pic-a.png', 16, 'picture', 'io'],
    ['a thumbnail that is not a PNG', 'pic-a.thumb.png', 16, 'thumbnail', 'io'],
  ] as const)('refuses to read %s from disk', async (_label, name, size, file, code) => {
    const { pictures } = store();
    await pictures.save('p1', { png: png(1), thumbnail: png(2) });
    const bytes = new Uint8Array(size);
    if (code === 'too-large') bytes.set(SIGNATURE);
    await writeFile(path.join(root, 'profile', 'p1', 'pictures', name), bytes);
    expect(await rejection(pictures.read('p1', 'pic-a', file))).toMatchObject({ code });
  });

  it.each([
    ['a picture that is not a PNG', 'pic-a.png'],
    ['a thumbnail that is not a PNG', 'pic-a.thumb.png'],
  ] as const)('refuses to copy %s from disk and adds no gallery entry', async (_label, name) => {
    const { pictures } = store();
    await pictures.save('p1', { png: png(1), thumbnail: png(2) });
    await writeFile(path.join(root, 'profile', 'p1', 'pictures', name), Uint8Array.from([1, 2, 3, 4]));
    expect(await rejection(pictures.copy('p1', 'pic-a'))).toMatchObject({ code: 'io' });
    expect((await pictures.list('p1', 'gallery')).map((item) => item.id)).toEqual(['pic-a']);
  });

  it('rejects an invalid place or picture file even when called directly without IPC', async () => {
    const { pictures } = store();
    await pictures.save('p1', { png: png(1), thumbnail: png(2) });
    // Reflect.get + Reflect.apply stand in for untyped runtime callers that bypass union types.
    const call = (method: string, args: unknown[]): Promise<unknown> => {
      const fn: unknown = Reflect.get(pictures, method);
      if (typeof fn !== 'function') throw new Error(`Missing method ${method}`);
      return Promise.resolve().then(() => {
        const result: unknown = Reflect.apply(fn, pictures, args);
        return result;
      });
    };
    expect(await rejection(call('list', ['p1', 'recycle']))).toMatchObject({ code: 'invalid-argument' });
    expect(await rejection(call('read', ['p1', 'pic-a', 'original']))).toMatchObject({ code: 'invalid-argument' });
  });

  it('rejects non-string document text even when called directly without IPC', async () => {
    const { documents } = store();
    const fn: unknown = Reflect.get(documents, 'write');
    if (typeof fn !== 'function') throw new Error('Missing documents.write');
    const badWrite = Promise.resolve().then(() => {
      const result: unknown = Reflect.apply(fn, documents, ['app', null]);
      return result;
    });
    expect(await rejection(badWrite)).toMatchObject({ code: 'invalid-argument' });
  });

  it('rejects an invalid deletionId on trash and purge even when called directly without IPC', async () => {
    const { pictures } = store();
    await pictures.save('p1', { id: 'pic-a', png: png(1), thumbnail: png(2) });
    expect(await rejection(pictures.trash('p1', 'pic-a', '../bad'))).toMatchObject({ code: 'invalid-argument' });
    await pictures.trash('p1', 'pic-a', 'del-1');
    expect(await rejection(pictures.purge('p1', 'pic-a', 'UPPER'))).toMatchObject({ code: 'invalid-argument' });
    expect((await pictures.list('p1', 'trash')).map((item) => item.id)).toEqual(['pic-a']);
  });

  it('refuses to move a picture when a file with the same id already exists in the destination', async () => {
    const { pictures } = store();
    const galleryDir = path.join(root, 'profile', 'p1', 'pictures');
    const trashDir = path.join(galleryDir, 'trash');
    await mkdir(trashDir, { recursive: true });
    await writeFile(path.join(galleryDir, 'pic-a.png'), png(1));
    await writeFile(path.join(galleryDir, 'pic-a.thumb.png'), png(11));
    await writeFile(path.join(trashDir, 'pic-a.png'), png(2));
    await writeFile(path.join(trashDir, 'pic-a.thumb.png'), png(22));

    expect(await rejection(pictures.trash('p1', 'pic-a'))).toMatchObject({
      code: 'io',
      message: 'Picture pic-a already exists in the trash.',
    });
    expect(await rejection(pictures.restore('p1', 'pic-a'))).toMatchObject({
      code: 'io',
      message: 'Picture pic-a already exists in the gallery.',
    });
    expect(new Uint8Array(await readFile(path.join(galleryDir, 'pic-a.png')))).toEqual(png(1));
    expect(new Uint8Array(await readFile(path.join(galleryDir, 'pic-a.thumb.png')))).toEqual(png(11));
    expect(new Uint8Array(await readFile(path.join(trashDir, 'pic-a.png')))).toEqual(png(2));
    expect(new Uint8Array(await readFile(path.join(trashDir, 'pic-a.thumb.png')))).toEqual(png(22));
  });

  it('reconciles misplaced thumbnails across gallery and trash and removes orphaned ones', async () => {
    const galleryDir = path.join(root, 'profile', 'p1', 'pictures');
    const trashDir = path.join(galleryDir, 'trash');
    await mkdir(trashDir, { recursive: true });

    // pic-g picture in gallery with thumbnail stranded in trash.
    await writeFile(path.join(galleryDir, 'pic-g.png'), png(1));
    await writeFile(path.join(trashDir, 'pic-g.thumb.png'), png(11));
    // pic-t picture in trash with thumbnail stranded in gallery.
    await writeFile(path.join(trashDir, 'pic-t.png'), png(2));
    await writeFile(path.join(galleryDir, 'pic-t.thumb.png'), png(22));
    // pic-dup exists with its own thumbnail in trash, plus a stale duplicate thumbnail in gallery.
    await writeFile(path.join(trashDir, 'pic-dup.png'), png(3));
    await writeFile(path.join(trashDir, 'pic-dup.thumb.png'), png(33));
    await writeFile(path.join(galleryDir, 'pic-dup.thumb.png'), png(99));
    // Orphaned thumbnails with no picture in either folder, plus a stray temporary file in trash.
    await writeFile(path.join(galleryDir, 'orphan-g.thumb.png'), png(4));
    await writeFile(path.join(trashDir, 'orphan-t.thumb.png'), png(5));
    await writeFile(path.join(trashDir, 'leftover.png.123.tmp'), 'partial');

    const { pictures } = store();
    expect((await pictures.list('p1', 'gallery')).map((item) => item.id)).toEqual(['pic-g']);
    expect((await pictures.list('p1', 'trash')).map((item) => item.id).toSorted()).toEqual(['pic-dup', 'pic-t']);
    expect((await readdir(galleryDir)).toSorted()).toEqual(['pic-g.png', 'pic-g.thumb.png', 'trash']);
    expect((await readdir(trashDir)).toSorted()).toEqual([
      'pic-dup.png',
      'pic-dup.thumb.png',
      'pic-t.png',
      'pic-t.thumb.png',
    ]);
    expect(new Uint8Array(await readFile(path.join(galleryDir, 'pic-g.thumb.png')))).toEqual(png(11));
    expect(new Uint8Array(await readFile(path.join(trashDir, 'pic-t.thumb.png')))).toEqual(png(22));
    expect(new Uint8Array(await readFile(path.join(trashDir, 'pic-dup.thumb.png')))).toEqual(png(33));
  });
});

// The renderer cannot make a link through the bridge, but another program or a restored backup
// can leave one under the data directory. Following it would read and overwrite files elsewhere.
describe('links under the data directory', () => {
  let outside: string;

  beforeEach(async () => {
    outside = await mkdtemp(path.join(os.tmpdir(), 'wkc-outside-'));
    await writeFile(path.join(outside, 'settings.json'), 'outside settings');
    await writeFile(path.join(outside, 'app.json'), 'outside app');
  });

  afterEach(async () => {
    await rm(outside, { recursive: true, force: true });
  });

  async function outsideUntouched() {
    expect((await readdir(outside)).toSorted()).toEqual(['app.json', 'settings.json']);
    expect(await readFile(path.join(outside, 'settings.json'), 'utf8')).toBe('outside settings');
    expect(await readFile(path.join(outside, 'app.json'), 'utf8')).toBe('outside app');
  }

  it.each([
    ['a linked profile directory', ['profile', 'p1'], 'dir'],
    ['a linked profile folder', ['profile'], 'parent'],
  ] as const)('refuses documents through %s', async (_label, linkSegments, kind) => {
    const link = path.join(root, ...linkSegments);
    await mkdir(path.dirname(link), { recursive: true });
    if (kind === 'parent') {
      await mkdir(path.join(outside, 'p1'));
      await writeFile(path.join(outside, 'p1', 'settings.json'), 'nested outside');
    }
    await symlink(outside, link, 'dir');
    const { documents } = store();
    const name = 'profile/p1/settings';
    expect(await rejection(documents.read(name))).toMatchObject({ code: 'forbidden' });
    expect(await rejection(documents.write(name, 'child data'))).toMatchObject({ code: 'forbidden' });
    expect(await rejection(documents.setAside(name))).toMatchObject({ code: 'forbidden' });
    expect(await rejection(documents.removeProfile('p1'))).toMatchObject({ code: 'forbidden' });
    if (kind === 'parent') {
      await rm(path.join(outside, 'p1'), { recursive: true });
    }
    await outsideUntouched();
  });

  it('refuses a document that is itself a link', async () => {
    await symlink(path.join(outside, 'app.json'), path.join(root, 'app.json'), 'file');
    const { documents } = store();
    expect(await rejection(documents.read('app'))).toMatchObject({ code: 'forbidden' });
    expect(await rejection(documents.write('app', '{}'))).toMatchObject({ code: 'forbidden' });
    await outsideUntouched();
  });

  it('refuses pictures through a linked pictures folder', async () => {
    await mkdir(path.join(root, 'profile', 'p1'), { recursive: true });
    await symlink(outside, path.join(root, 'profile', 'p1', 'pictures'), 'dir');
    const { pictures } = store();
    expect(await rejection(pictures.save('p1', { png: png(1), thumbnail: png(2) }))).toMatchObject({
      code: 'forbidden',
    });
    expect(await rejection(pictures.list('p1', 'gallery'))).toMatchObject({ code: 'forbidden' });
    expect(await rejection(pictures.read('p1', 'settings', 'picture'))).toMatchObject({ code: 'forbidden' });
    await outsideUntouched();
  });

  it('leaves a linked picture file out of the list and refuses to read or move it', async () => {
    const { pictures } = store();
    await pictures.save('p1', { png: png(1), thumbnail: png(2) });
    const dir = path.join(root, 'profile', 'p1', 'pictures');
    await symlink(path.join(outside, 'app.json'), path.join(dir, 'linked.png'), 'file');
    expect((await pictures.list('p1', 'gallery')).map((p) => p.id)).toEqual(['pic-a']);
    expect(await rejection(pictures.read('p1', 'linked', 'picture'))).toMatchObject({ code: 'forbidden' });
    expect(await rejection(pictures.copy('p1', 'linked'))).toMatchObject({ code: 'forbidden' });
    await outsideUntouched();
  });

  // One stray link must cost that one file, never the child's whole gallery.
  it.each([
    ['a picture in recently deleted', 'deleted', 'stray.png'],
    ['a thumbnail with no picture in the gallery', 'gallery', 'stray.thumb.png'],
    ['a thumbnail with no picture in the trash', 'trash', 'stray.thumb.png'],
    ['a thumbnail with no picture in recently deleted', 'deleted', 'stray.thumb.png'],
    ['a deletion date with no picture', 'deleted', 'stray.deleted'],
    ['a staged picture', 'gallery', 'stray.png.staged'],
    ['a staged thumbnail', 'gallery', 'stray.thumb.png.staged'],
  ])('keeps every picture working beside a link that is %s', async (_label, place, name) => {
    const pictureDir = path.join(root, 'profile', 'p1', ...(place === 'gallery' ? ['pictures'] : ['pictures', place]));
    await mkdir(pictureDir, { recursive: true });
    await symlink(path.join(outside, 'app.json'), path.join(pictureDir, name), 'file');
    const { pictures } = store();
    await pictures.save('p1', { id: 'sun', png: png(1), thumbnail: png(2) });
    await pictures.copy('p1', 'sun', 'sun-two');
    await pictures.trash('p1', 'sun');
    await pictures.purge('p1', 'sun');
    expect((await pictures.list('p1', 'deleted')).map((p) => p.id)).toEqual(['sun']);
    expect(await pictures.read('p1', 'sun', 'picture')).toEqual(png(1));
    await pictures.restore('p1', 'sun');
    expect((await pictures.list('p1', 'gallery')).map((p) => p.id).toSorted()).toEqual(['sun', 'sun-two']);
    expect(await pictures.list('p1', 'trash')).toEqual([]);
    await outsideUntouched();
  });

  it.each([
    ['thumbnail', 'old.thumb.png'],
    ['deletion date', 'old.deleted'],
  ])('leaves a linked %s of a deleted picture alone, even once the picture expires', async (_label, name) => {
    const deleted = path.join(root, 'profile', 'p1', 'pictures', 'deleted');
    await mkdir(deleted, { recursive: true });
    await writeFile(path.join(deleted, 'old.png'), png(7));
    await symlink(path.join(outside, 'app.json'), path.join(deleted, name), 'file');
    const { pictures } = store();
    expect((await pictures.list('p1', 'deleted')).map((p) => p.id)).toEqual(['old']);
    clock += 400 * 24 * 60 * 60 * 1000;
    await pictures.list('p1', 'deleted');
    await pictures.save('p1', { id: 'sun', png: png(1), thumbnail: png(2) });
    expect((await lstat(path.join(deleted, name))).isSymbolicLink()).toBe(true);
    await outsideUntouched();
  });

  it('brings back a deleted picture whose deletion date is a link', async () => {
    const deleted = path.join(root, 'profile', 'p1', 'pictures', 'deleted');
    await mkdir(deleted, { recursive: true });
    await writeFile(path.join(deleted, 'old.png'), png(7));
    await symlink(path.join(outside, 'app.json'), path.join(deleted, 'old.deleted'), 'file');
    const { pictures } = store();
    await pictures.restore('p1', 'old');
    expect((await pictures.list('p1', 'gallery')).map((p) => p.id)).toEqual(['old']);
    await outsideUntouched();
  });

  it('still works when the data directory itself is reached through a link', async () => {
    const linkedRoot = path.join(outside, 'linked-root');
    await symlink(root, linkedRoot, 'dir');
    const { documents } = createFileStore(linkedRoot);
    await documents.write('profile/p1/settings', '{"version":1}');
    expect(await documents.read('profile/p1/settings')).toBe('{"version":1}');
    await rm(linkedRoot);
  });
});

const movieData = (frames: string[], speed: 'slow' | 'medium' | 'fast' = 'medium') =>
  JSON.stringify({ version: 1, kind: 'movie', speed, frames });

const DAY_MS = 24 * 60 * 60 * 1000;

describe('documents backup, activities, and version recovery', () => {
  it('reads null before any backup exists, reads back last-good after write, and rejects an oversized backup', async () => {
    const { documents } = store();
    expect(await documents.readBackup('app')).toBeNull();
    await documents.write('app', '{"ok":true}');
    expect(await documents.readBackup('app')).toBe('{"ok":true}');
    await writeFile(path.join(root, 'app.json.last-good'), 'x'.repeat(MAX_DOCUMENT_BYTES + 1));
    expect(await rejection(documents.readBackup('app'))).toMatchObject({ code: 'too-large' });
  });

  it('still saves the primary document when writing the last-good copy fails', async () => {
    await mkdir(path.join(root, 'app.json.last-good'), { recursive: true });
    const { documents } = store();
    await expect(documents.write('app', '{"saved":true}')).resolves.toBeUndefined();
    expect(await documents.read('app')).toBe('{"saved":true}');
  });

  it('lists saved activity ids sorted, ignores stray names, and rejects unsafe profile ids', async () => {
    const { documents } = store();
    expect(await documents.activities('p1')).toEqual([]);
    const activityDir = path.join(root, 'profile', 'p1', 'activity');
    await mkdir(activityDir, { recursive: true });
    await writeFile(path.join(activityDir, 'zeta.json'), '{}');
    await writeFile(path.join(activityDir, 'alpha.json.last-good'), '{}');
    await writeFile(path.join(activityDir, 'notes.txt'), 'ignore');
    await writeFile(path.join(activityDir, 'Bad Id.json'), '{}');
    expect(await documents.activities('p1')).toEqual(['alpha', 'zeta']);
    expect(await rejection(documents.activities('../bad'))).toMatchObject({ code: 'invalid-argument' });
  });

  it('sets aside newer documents and takes them back once upTo reaches their version', async () => {
    const { documents } = store();
    await documents.write('app', '{"version":2}');
    expect(await documents.setAside('app', 2)).toBe(true);
    await documents.write('app', '{"version":1}');

    // A reader that only understands v1 leaves the v1 document in place.
    expect(await documents.read('app', 1)).toBe('{"version":1}');
    // A reader that understands v2 promotes the set-aside v2 file and keeps v1 as replaced.
    expect(await documents.read('app', 2)).toBe('{"version":2}');
    const entries = await readdir(root);
    expect(entries.some((name) => name.startsWith('app.json.replaced-'))).toBe(true);
  });

  it('clears opened-picture tracking when a profile is removed', async () => {
    const { documents, pictures } = store();
    await pictures.save('p1', { id: 'pic-a', png: png(1), thumbnail: png(10) });
    await pictures.read('p1', 'pic-a', 'picture');
    await documents.removeProfile('p1');

    // After removal, saving and overwriting pic-a without reading it must not treat it as opened.
    await pictures.save('p1', { id: 'pic-a', png: png(1), thumbnail: png(10) });
    await pictures.save('p1', { id: 'pic-a', png: png(2), thumbnail: png(20) });
    expect(await pictures.list('p1', 'deleted')).toEqual([]);
  });
});

describe('pictures edge cases and retention stamps', () => {
  it('lists only safe profile directories containing a pictures folder', async () => {
    const profilesRoot = path.join(root, 'profile');
    await mkdir(path.join(profilesRoot, 'p-b', 'pictures'), { recursive: true });
    await mkdir(path.join(profilesRoot, 'p-a', 'pictures'), { recursive: true });
    await mkdir(path.join(profilesRoot, 'no-pics'), { recursive: true });
    await mkdir(path.join(profilesRoot, 'Bad Name', 'pictures'), { recursive: true });
    await writeFile(path.join(profilesRoot, 'stray-file'), 'x');
    expect(await store().pictures.profiles()).toEqual(['p-a', 'p-b']);
  });

  it('returns an empty list of picture profiles when no profile directory exists yet', async () => {
    expect(await store().pictures.profiles()).toEqual([]);
  });

  it('refuses to save or copy into an id held in trash or recently deleted', async () => {
    const { pictures } = store();
    await pictures.save('p1', { id: 'src', png: png(1), thumbnail: png(10) });
    await pictures.save('p1', { id: 'pic-del', png: png(2), thumbnail: png(20) });
    await pictures.save('p1', { id: 'pic-tr', png: png(3), thumbnail: png(30) });
    await pictures.trash('p1', 'pic-tr');
    await pictures.trash('p1', 'pic-del');
    await pictures.purge('p1', 'pic-del');

    expect(await rejection(pictures.save('p1', { id: 'pic-del', png: png(4), thumbnail: png(40) }))).toEqual({
      code: 'not-found',
      message: 'Picture pic-del was deleted.',
    });
    expect(await rejection(pictures.copy('p1', 'src', 'pic-tr'))).toEqual({
      code: 'not-found',
      message: 'Picture pic-tr is in the trash.',
    });
    expect(await rejection(pictures.copy('p1', 'src', 'pic-del'))).toEqual({
      code: 'not-found',
      message: 'Picture pic-del was deleted.',
    });
  });

  it('returns the existing picture summary when copying to an existing gallery id', async () => {
    const { pictures } = store();
    await pictures.save('p1', { id: 'src', png: png(1), thumbnail: png(10) });
    const existing = await pictures.save('p1', { id: 'dst', png: png(2), thumbnail: png(20) });
    const copied = await pictures.copy('p1', 'src', 'dst');
    expect(copied).toEqual(existing);
    expect(await pictures.read('p1', 'dst', 'picture')).toEqual(png(2));
  });

  it('copies a picture even when its source thumbnail is missing', async () => {
    const { pictures } = store();
    await pictures.save('p1', { id: 'src', png: png(1), thumbnail: png(10) });
    await rm(path.join(root, 'profile', 'p1', 'pictures', 'src.thumb.png'));
    const copied = await pictures.copy('p1', 'src', 'dst');
    expect(copied.id).toBe('dst');
    expect(await pictures.read('p1', 'dst', 'picture')).toEqual(png(1));
    expect(await rejection(pictures.read('p1', 'dst', 'thumbnail'))).toEqual({
      code: 'not-found',
      message: 'No thumbnail for picture dst.',
    });
  });

  it('rejects reading a picture path that is a directory instead of a file', async () => {
    const dir = path.join(root, 'profile', 'p1', 'pictures', 'pic-a.png');
    await mkdir(dir, { recursive: true });
    expect(await rejection(store().pictures.read('p1', 'pic-a', 'picture'))).toMatchObject({
      code: 'io',
      message: 'The saved picture is not a file.',
    });
  });

  it('uses deletion sequence numbers to keep the most recently purged item when timestamps match', async () => {
    const capped = createFileStore(root, { now: () => clock, maxDeletedBytes: 1 });
    await capped.pictures.save('p1', { id: 'first', png: png(1), thumbnail: png(10) });
    await capped.works.save('p1', 'movie', {
      id: 'second',
      data: movieData(['f1']),
      thumbnail: png(2),
      putAssets: { f1: png(20) },
    });
    await capped.pictures.trash('p1', 'first');
    await capped.pictures.purge('p1', 'first');
    await capped.works.trash('p1', 'movie', 'second');
    await capped.works.purge('p1', 'movie', 'second');

    expect(await capped.pictures.list('p1', 'deleted')).toEqual([]);
    expect((await capped.works.list('p1', 'movie', 'deleted')).items.map((w) => w.id)).toEqual(['second']);
  });

  it('treats damaged, zero, negative, and oversized deletion stamps as newly deleted and rewrites them', async () => {
    const deletedDir = path.join(root, 'profile', 'p1', 'pictures', 'deleted');
    await mkdir(deletedDir, { recursive: true });
    const cases: Array<[string, string]> = [
      ['bad-text', 'not-a-date'],
      ['zero-ts', '0:1'],
      ['neg-seq', `${clock}:-2`],
      ['too-big-int', '99999999999999999999:0'],
      ['oversized', '1'.repeat(80)],
    ];
    for (const [id, stamp] of cases) {
      await writeFile(path.join(deletedDir, `${id}.png`), png(1));
      await writeFile(path.join(deletedDir, `${id}.deleted`), stamp);
    }
    await writeFile(path.join(deletedDir, 'legacy.png'), png(2));
    await writeFile(path.join(deletedDir, 'legacy.deleted'), String(clock - 5 * DAY_MS));
    // Non-file .deleted entry and orphan .deleted stamp must not break recovery or sequence scanning.
    await mkdir(path.join(deletedDir, 'dir-stamp.deleted'));
    await writeFile(path.join(deletedDir, 'orphan.deleted'), `${clock}:99`);
    await writeFile(path.join(deletedDir, 'ignore.txt'), 'x');

    const { pictures } = store();
    const listed = await pictures.list('p1', 'deleted');
    expect(listed.map((item) => item.id).toSorted()).toEqual([
      'bad-text',
      'legacy',
      'neg-seq',
      'oversized',
      'too-big-int',
      'zero-ts',
    ]);
    for (const [id] of cases) {
      expect(await readFile(path.join(deletedDir, `${id}.deleted`), 'utf8')).toMatch(new RegExp(`^${clock}:\\d+$`));
    }
    expect(await readdir(deletedDir)).not.toContain('orphan.deleted');
  });

  it('removes expired pictures, thumbnails, and deletion stamps during pruning', async () => {
    const { pictures } = store();
    await pictures.save('p1', { id: 'old', png: png(1), thumbnail: png(10) });
    await pictures.trash('p1', 'old');
    await pictures.purge('p1', 'old');
    clock += 31 * DAY_MS;
    expect(await pictures.list('p1', 'deleted')).toEqual([]);
    expect(await readdir(path.join(root, 'profile', 'p1', 'pictures', 'deleted'))).toEqual([]);
  });

  it('keeps an opened picture without a thumbnail and still saves when keeping the replaced copy fails', async () => {
    const { pictures } = store();
    await pictures.save('p1', { id: 'chosen', png: png(1), thumbnail: png(10) });
    await rm(path.join(root, 'profile', 'p1', 'pictures', 'chosen.thumb.png'));
    await pictures.read('p1', 'chosen', 'picture');
    await pictures.save('p1', { id: 'chosen', png: png(2), thumbnail: png(20) });
    expect((await pictures.list('p1', 'deleted')).map((item) => item.id)).toEqual(['pic-a']);

    // Block the next backup id's deletion stamp with a directory so keepReplacedVersion fails without blocking save.
    const nextBackupId = ids[0];
    if (nextBackupId === undefined) throw new Error('Expected a backup id.');
    await mkdir(path.join(root, 'profile', 'p1', 'pictures', 'deleted', `${nextBackupId}.deleted`), {
      recursive: true,
    });
    await pictures.read('p1', 'chosen', 'picture');
    await pictures.save('p1', { id: 'chosen', png: png(3), thumbnail: png(30) });
    expect(await pictures.read('p1', 'chosen', 'picture')).toEqual(png(3));
  });
});

describe('works storage, validation, retention, and recovery', () => {
  it('lists only safe profile directories containing a works folder', async () => {
    expect(await store().works.profiles()).toEqual([]);
    const profilesRoot = path.join(root, 'profile');
    await mkdir(path.join(profilesRoot, 'p-b', 'works'), { recursive: true });
    await mkdir(path.join(profilesRoot, 'p-a', 'works'), { recursive: true });
    await mkdir(path.join(profilesRoot, 'no-works'), { recursive: true });
    await mkdir(path.join(profilesRoot, 'Bad Name', 'works'), { recursive: true });
    await writeFile(path.join(profilesRoot, 'stray-file'), 'x');
    expect(await store().works.profiles()).toEqual(['p-a', 'p-b']);
  });

  it('saves, reads, copies, trashes, restores from deleted, and expires works', async () => {
    const { works } = store();
    const saved = await works.save('p1', 'movie', {
      id: 'm1',
      data: movieData(['f1', 'f2'], 'slow'),
      thumbnail: png(10),
      putAssets: { f1: png(11), f2: png(12) },
      updatedAt: 5_000,
    });
    expect(saved).toEqual({ id: 'm1', kind: 'movie', updatedAt: 5_000 });
    expect(await works.readData('p1', 'movie', 'm1')).toBe(movieData(['f1', 'f2'], 'slow'));
    expect(await works.readThumbnail('p1', 'movie', 'm1')).toEqual(png(10));
    expect(await works.listAssets('p1', 'movie', 'm1')).toEqual(['f1', 'f2']);
    expect(await works.readAsset('p1', 'movie', 'm1', 'f2')).toEqual(png(12));

    // Copying to an existing different id returns that existing work idempotently.
    const existing = await works.save('p1', 'movie', {
      id: 'm2',
      data: movieData(['f1'], 'fast'),
      thumbnail: png(20),
      putAssets: { f1: png(21) },
      updatedAt: 6_000,
    });
    expect(await works.copy('p1', 'movie', 'm1', 'm2')).toEqual(existing);

    // Rejects invalid asset plan.
    expect(
      await rejection(
        works.save('p1', 'movie', {
          id: 'bad',
          data: movieData(['f1']),
          thumbnail: png(1),
          putAssets: { extra: png(2) },
        }),
      ),
    ).toMatchObject({ code: 'invalid-argument' });

    // Trash, refuse save/copy under trash id, purge, refuse save/copy under deleted id.
    await works.trash('p1', 'movie', 'm1', 'del-1');
    expect(await rejection(works.trash('p1', 'movie', 'm1', '../bad'))).toMatchObject({ code: 'invalid-argument' });
    expect(await rejection(works.purge('p1', 'movie', 'm1', 'UPPER'))).toMatchObject({ code: 'invalid-argument' });
    expect(
      await rejection(
        works.save('p1', 'movie', { id: 'm1', data: movieData(['f1']), thumbnail: png(1), putAssets: { f1: png(2) } }),
      ),
    ).toEqual({ code: 'not-found', message: 'Work m1 is in the trash.' });

    await works.purge('p1', 'movie', 'm1', 'del-2');
    expect(
      await rejection(
        works.save('p1', 'movie', { id: 'm1', data: movieData(['f1']), thumbnail: png(1), putAssets: { f1: png(2) } }),
      ),
    ).toEqual({ code: 'not-found', message: 'Work m1 was deleted.' });

    // Restore from deleted removes the .deleted stamp.
    const restored = await works.restore('p1', 'movie', 'm1');
    expect(restored.id).toBe('m1');
    expect(restored.kind).toBe('movie');
    expect(await readdir(path.join(root, 'profile', 'p1', 'works', 'movie', 'deleted'))).toEqual([]);

    // Purge again and expire past retention limit.
    await works.trash('p1', 'movie', 'm1');
    await works.purge('p1', 'movie', 'm1');
    clock += 31 * DAY_MS;
    expect(await works.list('p1', 'movie', 'deleted')).toEqual({ items: [], unreadable: 0 });
    expect(await readdir(path.join(root, 'profile', 'p1', 'works', 'movie', 'deleted'))).toEqual([]);
  });

  it('rejects missing works, missing thumbnails, missing assets, and non-directory assets entries', async () => {
    const { works } = store();
    expect(await rejection(works.readData('p1', 'movie', 'ghost'))).toEqual({
      code: 'not-found',
      message: 'No movie ghost.',
    });
    expect(await rejection(works.readThumbnail('p1', 'movie', 'ghost'))).toEqual({
      code: 'not-found',
      message: 'No thumbnail for movie ghost.',
    });
    expect(await rejection(works.listAssets('p1', 'movie', 'ghost'))).toEqual({
      code: 'not-found',
      message: 'No movie ghost.',
    });
    expect(await rejection(works.readAsset('p1', 'movie', 'ghost', 'f1'))).toEqual({
      code: 'not-found',
      message: 'No asset f1 for movie ghost.',
    });
    expect(await rejection(works.copy('p1', 'movie', 'ghost', 'dst'))).toEqual({
      code: 'not-found',
      message: 'No movie ghost in saved.',
    });

    await works.save('p1', 'movie', {
      id: 'm1',
      data: movieData(['f1']),
      thumbnail: png(1),
      putAssets: { f1: png(2) },
    });
    const m1Dir = path.join(root, 'profile', 'p1', 'works', 'movie', 'saved', 'm1');
    const ver = (await readFile(path.join(m1Dir, 'current'), 'utf8')).trim();
    await rm(path.join(m1Dir, ver, 'thumb.png'));
    expect(await rejection(works.readThumbnail('p1', 'movie', 'm1'))).toMatchObject({ code: 'not-found' });
    expect(await rejection(works.readAsset('p1', 'movie', 'm1', 'missing'))).toMatchObject({ code: 'not-found' });

    // Remove assets dir: copy fails validation, listAssets returns [].
    await rm(path.join(m1Dir, ver, 'assets'), { recursive: true, force: true });
    expect(await works.listAssets('p1', 'movie', 'm1')).toEqual([]);
    expect(await rejection(works.copy('p1', 'movie', 'm1', 'dst'))).toMatchObject({ code: 'io' });

    // Replace assets dir with a regular file.
    await writeFile(path.join(m1Dir, ver, 'assets'), 'not-a-dir');
    expect(await rejection(works.listAssets('p1', 'movie', 'm1'))).toEqual({
      code: 'io',
      message: 'The saved work assets folder is not a directory.',
    });
    expect(await rejection(works.readAsset('p1', 'movie', 'm1', 'f1'))).toEqual({
      code: 'io',
      message: 'The saved work assets folder is not a directory.',
    });

    // Missing data.json inside active version folder.
    await rm(path.join(m1Dir, ver, 'data.json'));
    expect(await rejection(works.copy('p1', 'movie', 'm1', 'dst'))).toEqual({
      code: 'not-found',
      message: 'No movie m1 in saved.',
    });
  });

  it('refuses to move a work when the target place already holds that id', async () => {
    const { works } = store();
    await works.save('p1', 'movie', {
      id: 'm1',
      data: movieData(['f1']),
      thumbnail: png(1),
      putAssets: { f1: png(2) },
    });
    const trashM1 = path.join(root, 'profile', 'p1', 'works', 'movie', 'trash', 'm1');
    await mkdir(trashM1, { recursive: true });
    expect(await rejection(works.trash('p1', 'movie', 'm1'))).toEqual({
      code: 'io',
      message: 'Work m1 already exists in trash.',
    });
  });

  it('reports unreadable saved and deleted works and skips cap-based pruning when sizes are unknown', async () => {
    const savedDir = path.join(root, 'profile', 'p1', 'works', 'movie', 'saved');
    await mkdir(savedDir, { recursive: true });
    // Unsafe name and plain file.
    await mkdir(path.join(savedDir, 'Bad Name'), { recursive: true });
    await writeFile(path.join(savedDir, 'stray-file'), 'x');
    // current is a directory.
    await mkdir(path.join(savedDir, 'dir-ptr', 'current'), { recursive: true });
    // current has invalid version names (uppercase, trailing hyphen, over length).
    for (const [id, ptr] of [
      ['bad-upper', 'v-ABC'],
      ['bad-dash', 'v-abc-'],
      ['bad-len', `v-${'a'.repeat(72)}`],
      ['missing-ver', 'v-missing'],
    ] as const) {
      await mkdir(path.join(savedDir, id), { recursive: true });
      await writeFile(path.join(savedDir, id, 'current'), ptr);
    }
    // Valid version dir without data.json.
    await mkdir(path.join(savedDir, 'no-data', 'v-1'), { recursive: true });
    await writeFile(path.join(savedDir, 'no-data', 'current'), 'v-1');

    // Deleted works: one healthy, plus damaged ones that force cap pruning to pause.
    const deletedDir = path.join(root, 'profile', 'p1', 'works', 'movie', 'deleted');
    await mkdir(path.join(deletedDir, 'ok', 'v-1', 'assets'), { recursive: true });
    await writeFile(path.join(deletedDir, 'ok', 'current'), 'v-1');
    await writeFile(path.join(deletedDir, 'ok', 'v-1', 'data.json'), movieData(['f1']));
    await writeFile(path.join(deletedDir, 'ok', 'v-1', 'thumb.png'), png(1));
    await writeFile(path.join(deletedDir, 'ok', 'v-1', 'assets', 'f1.png'), png(2));
    await writeFile(path.join(deletedDir, 'ok.deleted'), String(clock - DAY_MS));
    // Symlink deletion stamp counts from now without reading target.
    const outsideStamp = path.join(root, 'outside-stamp.txt');
    await writeFile(outsideStamp, '1:0');
    await mkdir(path.join(deletedDir, 'sym-stamp', 'v-1'), { recursive: true });
    await writeFile(path.join(deletedDir, 'sym-stamp', 'current'), 'v-1');
    await writeFile(path.join(deletedDir, 'sym-stamp', 'v-1', 'data.json'), movieData(['f1']));
    await writeFile(path.join(deletedDir, 'sym-stamp', 'v-1', 'thumb.png'), png(1));
    await symlink(outsideStamp, path.join(deletedDir, 'sym-stamp.deleted'), 'file');
    // Damaged entries: unsafe name, no current, no data, no thumb, non-dir assets, non-file asset.
    await mkdir(path.join(deletedDir, 'Bad Name'), { recursive: true });
    await mkdir(path.join(deletedDir, 'no-data', 'v-1'), { recursive: true });
    await writeFile(path.join(deletedDir, 'no-data', 'current'), 'v-1');
    await mkdir(path.join(deletedDir, 'no-thumb', 'v-1'), { recursive: true });
    await writeFile(path.join(deletedDir, 'no-thumb', 'current'), 'v-1');
    await writeFile(path.join(deletedDir, 'no-thumb', 'v-1', 'data.json'), movieData(['f1']));
    await mkdir(path.join(deletedDir, 'bad-assets', 'v-1'), { recursive: true });
    await writeFile(path.join(deletedDir, 'bad-assets', 'current'), 'v-1');
    await writeFile(path.join(deletedDir, 'bad-assets', 'v-1', 'data.json'), movieData(['f1']));
    await writeFile(path.join(deletedDir, 'bad-assets', 'v-1', 'thumb.png'), png(1));
    await writeFile(path.join(deletedDir, 'bad-assets', 'v-1', 'assets'), 'file');
    await mkdir(path.join(deletedDir, 'dir-asset', 'v-1', 'assets', 'f1.png'), { recursive: true });
    await writeFile(path.join(deletedDir, 'dir-asset', 'current'), 'v-1');
    await writeFile(path.join(deletedDir, 'dir-asset', 'v-1', 'data.json'), movieData(['f1']));
    await writeFile(path.join(deletedDir, 'dir-asset', 'v-1', 'thumb.png'), png(1));
    // Recovery folder cases: uncommitted version removed, unexpected entry kept, stale version removed, orphan stamp removed.
    await mkdir(path.join(savedDir, 'uncommitted', 'v-1'), { recursive: true });
    await writeFile(path.join(savedDir, 'uncommitted', 'leftover.tmp'), 'tmp');
    await mkdir(path.join(savedDir, 'unexpected', 'v-1'), { recursive: true });
    await writeFile(path.join(savedDir, 'unexpected', 'note.txt'), 'keep');
    await mkdir(path.join(savedDir, 'stale', 'v-old'), { recursive: true });
    await mkdir(path.join(savedDir, 'stale', 'v-new'), { recursive: true });
    await writeFile(path.join(savedDir, 'stale', 'current'), 'v-new');
    await writeFile(path.join(savedDir, 'stale', 'v-new', 'data.json'), movieData(['f1']));
    await writeFile(path.join(savedDir, 'stale', 'v-new', 'assets'), 'not-a-dir');
    await writeFile(path.join(deletedDir, 'orphan.deleted'), `${clock}:9`);

    // Even with a 1-byte cap, ok and sym-stamp survive because unreadable deleted works pause cap pruning.
    const capped = createFileStore(root, { now: () => clock, maxDeletedBytes: 1 });
    const savedList = await capped.works.list('p1', 'movie', 'saved');
    expect(savedList.items.map((w) => w.id)).toEqual(['stale']);
    expect(savedList.unreadable).toBeGreaterThanOrEqual(7);

    const deletedList = await capped.works.list('p1', 'movie', 'deleted');
    expect(deletedList.items.map((w) => w.id).toSorted()).toEqual(['ok', 'sym-stamp']);
    expect(deletedList.unreadable).toBeGreaterThanOrEqual(5);

    expect(await readdir(savedDir)).not.toContain('uncommitted');
    expect(await readdir(savedDir)).toContain('unexpected');
    expect(await readdir(path.join(savedDir, 'stale'))).toEqual(['current', 'v-new']);
    expect(await readdir(deletedDir)).not.toContain('orphan.deleted');
  });
});

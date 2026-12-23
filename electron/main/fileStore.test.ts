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
    expect(await rejection(pictures[action]('p1', 'ghost'))).toMatchObject({
      code: 'not-found',
      message: expect.stringContaining('ghost'),
    });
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
      return Promise.resolve().then(() => Reflect.apply(fn, pictures, args));
    };
    expect(await rejection(call('list', ['p1', 'recycle']))).toMatchObject({ code: 'invalid-argument' });
    expect(await rejection(call('read', ['p1', 'pic-a', 'original']))).toMatchObject({ code: 'invalid-argument' });
  });

  it('rejects non-string document text even when called directly without IPC', async () => {
    const { documents } = store();
    const fn: unknown = Reflect.get(documents, 'write');
    if (typeof fn !== 'function') throw new Error('Missing documents.write');
    const badWrite = Promise.resolve().then(() => Reflect.apply(fn, documents, ['app', null]));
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

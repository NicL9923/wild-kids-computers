import type * as FsPromises from 'node:fs/promises';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PicturePlace } from '../../src/core/platform/names.ts';
import { createFileStore } from './fileStore.ts';

/**
 * A picture and its thumbnail are two files, so saving or moving them takes more than one step
 * on disk. These tests stop the store at each step in turn, either with a write error or by
 * never finishing, as a crash would, and check what a gallery listing shows afterwards.
 */
const fault = vi.hoisted(() => {
  const state = {
    steps: 0,
    at: 0,
    mode: 'error' as 'error' | 'crash',
    async step(): Promise<void> {
      state.steps += 1;
      if (state.steps !== state.at) return;
      if (state.mode === 'crash') await new Promise<never>(() => undefined);
      throw Object.assign(new Error('ENOSPC: no space left on device'), { code: 'ENOSPC' });
    },
  };
  return state;
});

vi.mock('node:fs/promises', async (importOriginal) => {
  const real = await importOriginal<typeof FsPromises>();
  return {
    ...real,
    // Creating a new file and renaming are the steps that change what is on disk.
    open: async (...args: Parameters<typeof real.open>) => {
      if (args[1] === 'wx') await fault.step();
      return real.open(...args);
    },
    rename: async (...args: Parameters<typeof real.rename>) => {
      await fault.step();
      return real.rename(...args);
    },
  };
});

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
/** A picture and its thumbnail carry the same marker byte, so a mismatched pair shows. */
const png = (marker: number) => Uint8Array.from([...SIGNATURE, marker]);
const pair = (marker: number) => ({ png: png(marker), thumbnail: png(marker + 100) });
const markerOf = (bytes: Uint8Array) => bytes.at(-1);

let root: string;
let ids: string[];

function store() {
  return createFileStore(root, { newId: () => ids.shift() ?? 'out-of-ids' });
}

beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), 'wkc-recovery-'));
  ids = ['pic-a', 'pic-b'];
  fault.steps = 0;
  fault.at = 0;
});

afterEach(async () => {
  fault.at = 0;
  await rm(root, { recursive: true, force: true });
});

/** Every listed picture with the markers of its picture and thumbnail. */
async function shown(place: PicturePlace, pictures = store().pictures) {
  const listed = await pictures.list('p1', place);
  return Promise.all(
    listed.map(async ({ id }) => ({
      id,
      picture: markerOf(await pictures.read('p1', id, 'picture')),
      thumbnail: (markerOf(await pictures.read('p1', id, 'thumbnail')) ?? 0) - 100,
    })),
  );
}

/** Runs `operation` with a fault at each step in turn until it finishes with no fault reached. */
async function atEveryStep(
  mode: 'error' | 'crash',
  prepare: () => Promise<void>,
  operation: (pictures: ReturnType<typeof store>['pictures']) => Promise<unknown>,
  check: () => Promise<void>,
  /** The operation goes on after some errors, as when keeping a replaced version fails. */
  bestEffort = false,
): Promise<number> {
  for (let at = 1; ; at += 1) {
    await rm(root, { recursive: true, force: true });
    ids = ['pic-a', 'pic-b'];
    fault.at = 0;
    await prepare();
    const { pictures } = store();
    fault.steps = 0;
    fault.at = at;
    fault.mode = mode;
    const pending = operation(pictures).then(
      () => 'done' as const,
      () => 'failed' as const,
    );
    // A crash never settles, so wait until the store has reached the stalled step. An error does
    // settle, so wait for it. Neither waits on a fixed delay, which a busy machine can outlast.
    let settled = false;
    const reachedStall = new Promise<'stalled'>((resolve) => {
      const look = (): void => {
        if (settled) return;
        if (fault.steps >= at) resolve('stalled');
        else setTimeout(look, 2);
      };
      look();
    });
    const outcome = await (mode === 'crash' ? Promise.race([pending, reachedStall]) : pending);
    settled = true;
    const stopped = fault.steps >= at;
    fault.at = 0;
    const stoppedOutcomes = mode === 'crash' ? ['stalled'] : bestEffort ? ['failed', 'done'] : ['failed'];
    expect(stopped ? stoppedOutcomes : ['done']).toContain(outcome);
    if (!stopped) return at - 1;
    await check();
  }
}

describe.each(['error', 'crash'] as const)('a picture save stopped by a %s at any step', (mode) => {
  it('lists the old picture with its old thumbnail, or the new one with its new thumbnail', async () => {
    const steps = await atEveryStep(
      mode,
      async () => {
        await store().pictures.save('p1', pair(1));
      },
      (pictures) => pictures.save('p1', { id: 'pic-a', ...pair(2) }),
      async () => {
        // After an error the same store goes on; after a crash the app starts again.
        const [item] = await shown('gallery');
        expect(item?.id).toBe('pic-a');
        expect(item?.thumbnail).toBe(item?.picture);
        expect((await readdir(path.join(root, 'profile', 'p1', 'pictures'))).toSorted()).toEqual([
          'pic-a.png',
          'pic-a.thumb.png',
        ]);
      },
    );
    expect(steps).toBeGreaterThan(2);
  });

  it('lists a new picture with its thumbnail or not at all', async () => {
    await atEveryStep(
      mode,
      async () => undefined,
      (pictures) => pictures.save('p1', pair(3)),
      async () => {
        const items = await shown('gallery');
        for (const item of items) expect(item.thumbnail).toBe(item.picture);
      },
    );
  });

  it('keeps a copy and its thumbnail together', async () => {
    await atEveryStep(
      mode,
      async () => {
        await store().pictures.save('p1', pair(4));
      },
      (pictures) => pictures.copy('p1', 'pic-a'),
      async () => {
        const items = await shown('gallery');
        expect(items.map((item) => item.id)).toContain('pic-a');
        for (const item of items) expect(item.thumbnail).toBe(item.picture);
      },
    );
  });

  it('keeps a purged picture whole, in the trash or in recently deleted', async () => {
    await atEveryStep(
      mode,
      async () => {
        const { pictures } = store();
        await pictures.save('p1', pair(6));
        await pictures.trash('p1', 'pic-a');
      },
      (pictures) => pictures.purge('p1', 'pic-a'),
      async () => {
        const { pictures } = store();
        const items = [...(await shown('trash', pictures)), ...(await shown('deleted', pictures))];
        expect(items).toEqual([{ id: 'pic-a', picture: 6, thumbnail: 6 }]);
      },
    );
  });

  it('keeps a restored deleted picture whole, and one of the two places has it', async () => {
    await atEveryStep(
      mode,
      async () => {
        const { pictures } = store();
        await pictures.save('p1', pair(7));
        await pictures.trash('p1', 'pic-a');
        await pictures.purge('p1', 'pic-a');
      },
      (pictures) => pictures.restore('p1', 'pic-a'),
      async () => {
        const { pictures } = store();
        const items = [...(await shown('deleted', pictures)), ...(await shown('gallery', pictures))];
        expect(items).toEqual([{ id: 'pic-a', picture: 7, thumbnail: 7 }]);
      },
    );
  });

  it('never loses the opened picture while a save keeps it and writes the new one', async () => {
    await atEveryStep(
      mode,
      async () => {
        await store().pictures.save('p1', pair(8));
      },
      async (pictures) => {
        await pictures.read('p1', 'pic-a', 'picture');
        await pictures.save('p1', { id: 'pic-a', ...pair(9) });
      },
      async () => {
        const { pictures } = store();
        const current = await shown('gallery', pictures);
        const kept = await shown('deleted', pictures);
        const markers = [...current, ...kept].map((item) => item.picture);
        // Keeping the old version is best effort, so an error there may leave only the new one.
        const gaveUpOnKeeping = mode === 'error' && current[0]?.picture === 9;
        expect(markers.includes(8) || gaveUpOnKeeping).toBe(true);
        for (const item of [...current, ...kept]) expect(item.thumbnail).toBe(item.picture);
      },
      true,
    );
  });

  it.each([
    ['trash', 'gallery', 'trash'],
    ['restore', 'trash', 'gallery'],
  ] as const)('keeps a picture moved by %s with its thumbnail', async (action, from, to) => {
    await atEveryStep(
      mode,
      async () => {
        const { pictures } = store();
        await pictures.save('p1', pair(5));
        if (from === 'trash') await pictures.trash('p1', 'pic-a');
      },
      (pictures) => pictures[action]('p1', 'pic-a'),
      async () => {
        const { pictures } = store();
        const items = [...(await shown(from, pictures)), ...(await shown(to, pictures))];
        expect(items).toEqual([{ id: 'pic-a', picture: 5, thumbnail: 5 }]);
        const galleryDir = path.join(root, 'profile', 'p1', 'pictures');
        const trashDir = path.join(galleryDir, 'trash');
        const galleryEntries = (await readdir(galleryDir)).toSorted();
        const trashEntries = (await readdir(trashDir)).toSorted();
        const inGallery = galleryEntries.includes('pic-a.png');
        expect({ galleryEntries, trashEntries }).toEqual(
          inGallery
            ? { galleryEntries: ['pic-a.png', 'pic-a.thumb.png', 'trash'], trashEntries: [] }
            : { galleryEntries: ['trash'], trashEntries: ['pic-a.png', 'pic-a.thumb.png'] },
        );
        const followUp = inGallery
          ? await pictures.copy('p1', 'pic-a').then(async (copied) => ({
              copiedId: copied.id,
              items: (await shown('gallery', pictures))
                .toSorted((a, b) => a.id.localeCompare(b.id))
                .map((item) => [item.id, item.picture, item.thumbnail]),
            }))
          : await pictures.purge('p1', 'pic-a').then(async () => ({
              gallery: (await readdir(galleryDir)).toSorted(),
              trash: await readdir(trashDir),
              deleted: (await readdir(path.join(galleryDir, 'deleted'))).toSorted(),
            }));
        expect(followUp).toEqual(
          inGallery
            ? {
                copiedId: 'pic-b',
                items: [
                  ['pic-a', 5, 5],
                  ['pic-b', 5, 5],
                ],
              }
            : {
                gallery: ['deleted', 'trash'],
                trash: [],
                deleted: ['pic-a.deleted', 'pic-a.png', 'pic-a.thumb.png'],
              },
        );
      },
    );
  });
});

it('rolls back the moved thumbnail immediately when renaming the picture fails', async () => {
  const { pictures } = store();
  await pictures.save('p1', pair(9));
  fault.steps = 0;
  fault.at = 2;
  fault.mode = 'error';
  await expect(pictures.trash('p1', 'pic-a')).rejects.toThrow('ENOSPC');
  fault.at = 0;
  const galleryDir = path.join(root, 'profile', 'p1', 'pictures');
  const trashDir = path.join(galleryDir, 'trash');
  // Checked directly on disk before any recovery call runs.
  expect((await readdir(galleryDir)).toSorted()).toEqual(['pic-a.png', 'pic-a.thumb.png', 'trash']);
  expect(await readdir(trashDir)).toEqual([]);
});

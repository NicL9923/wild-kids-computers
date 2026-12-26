import type * as FsPromises from 'node:fs/promises';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WorkPlace } from '../../src/core/platform/names.ts';
import { parseWorkData } from '../../src/core/storage/works.ts';
import { createFileStore } from './fileStore.ts';

/**
 * Fault-injects every file mutation step (`open('wx')`, `mkdir`, `rename`, `rm`) during work
 * save, copy, trash, restore, and purge, then reopens the store and checks for old or new,
 * never a mix, plus clean retry and idempotent recovery.
 */
const fault = vi.hoisted(() => {
  const state = {
    active: false,
    steps: 0,
    at: 0,
    mode: 'error' as 'error' | 'crash',
    async step(): Promise<void> {
      if (!state.active) return;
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
    open: async (...args: Parameters<typeof real.open>) => {
      if (args[1] === 'wx') await fault.step();
      return real.open(...args);
    },
    mkdir: async (...args: Parameters<typeof real.mkdir>) => {
      await fault.step();
      return real.mkdir(...args);
    },
    rename: async (...args: Parameters<typeof real.rename>) => {
      await fault.step();
      return real.rename(...args);
    },
    rm: async (...args: Parameters<typeof real.rm>) => {
      await fault.step();
      return real.rm(...args);
    },
  };
});

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const png = (marker: number) => Uint8Array.from([...SIGNATURE, marker]);
const movieData = (frames: string[], speed: 'slow' | 'medium' | 'fast' = 'medium') =>
  JSON.stringify({ version: 1, kind: 'movie', speed, frames });

let root: string;
let idCounter: number;

function store() {
  return createFileStore(root, { newId: () => `id-${idCounter++}` });
}

beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), 'wkc-works-recovery-'));
  idCounter = 1;
  fault.active = false;
  fault.steps = 0;
  fault.at = 0;
});

afterEach(async () => {
  fault.active = false;
  fault.at = 0;
  await rm(root, { recursive: true, force: true });
});

interface WorkSnapshot {
  id: string;
  speed: string;
  thumb: number | undefined;
  frames: Record<string, number | undefined>;
}

async function readSnapshot(works: ReturnType<typeof store>['works'], id: string): Promise<WorkSnapshot> {
  const parsed = parseWorkData('movie', await works.readData('p1', 'movie', id));
  if (!parsed.ok) throw new Error(`Invalid movie data for ${id}: ${parsed.reason}`);
  const data = parsed.value;
  const thumb = (await works.readThumbnail('p1', 'movie', id)).at(-1);
  const assets = await works.listAssets('p1', 'movie', id);
  expect(assets).toEqual([...data.frames].toSorted());
  const frames: Record<string, number | undefined> = {};
  for (const frame of assets) {
    frames[frame] = (await works.readAsset('p1', 'movie', id, frame)).at(-1);
  }
  return { id, speed: data.speed, thumb, frames };
}

async function listedIds(works: ReturnType<typeof store>['works'], place: WorkPlace): Promise<string[]> {
  return (await works.list('p1', 'movie', place)).map((item) => item.id);
}

async function atEveryStep(
  mode: 'error' | 'crash',
  prepare: () => Promise<void>,
  operation: (works: ReturnType<typeof store>['works']) => Promise<unknown>,
  check: () => Promise<void>,
): Promise<number> {
  for (let at = 1; ; at += 1) {
    fault.active = false;
    await rm(root, { recursive: true, force: true });
    idCounter = 1;
    await prepare();
    const { works } = store();
    fault.steps = 0;
    fault.at = at;
    fault.mode = mode;
    fault.active = true;
    const pending = operation(works).then(
      () => 'done' as const,
      () => 'failed' as const,
    );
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
    fault.active = false;
    const stopped = fault.steps >= at;
    fault.at = 0;
    if (!stopped) {
      if (outcome !== 'done') throw new Error(`Expected final un-faulted run to succeed, got ${outcome}.`);
      return at - 1;
    }
    // Wait for any best-effort post-commit cleanup to settle? On error mode, `pending` already settled.
    await check();
  }
}

describe.each(['error', 'crash'] as const)('saved work %s at every file operation', (mode) => {
  it('save (new work): leaves nothing or the complete new work, and retry succeeds', async () => {
    const steps = await atEveryStep(
      mode,
      async () => undefined,
      (works) =>
        works.save('p1', 'movie', {
          id: 'm1',
          data: movieData(['f1', 'f2'], 'slow'),
          thumbnail: png(10),
          putAssets: { f1: png(11), f2: png(12) },
        }),
      async () => {
        // Reopen twice to verify recovery is idempotent.
        const first = store().works;
        const ids = await listedIds(first, 'saved');
        expect(ids === ids && (ids.length === 0 || ids[0] === 'm1')).toBe(true);
        const snap = ids.length === 1 ? await readSnapshot(first, 'm1') : null;
        expect([null, { id: 'm1', speed: 'slow', thumb: 10, frames: { f1: 11, f2: 12 } }]).toContainEqual(snap);
        const second = store().works;
        expect(await listedIds(second, 'saved')).toEqual(ids);
        // Retry with the same id always lands cleanly.
        await second.save('p1', 'movie', {
          id: 'm1',
          data: movieData(['f1', 'f2'], 'fast'),
          thumbnail: png(20),
          putAssets: { f1: png(21), f2: png(22) },
        });
        expect(await readSnapshot(second, 'm1')).toEqual({
          id: 'm1',
          speed: 'fast',
          thumb: 20,
          frames: { f1: 21, f2: 22 },
        });
      },
    );
    expect(steps).toBeGreaterThan(5);
  });

  it('save (replace frame F with G, finding 13): leaves exact old or exact new, never a mix', async () => {
    const steps = await atEveryStep(
      mode,
      async () => {
        await store().works.save('p1', 'movie', {
          id: 'm1',
          data: movieData(['keep', 'old-f'], 'slow'),
          thumbnail: png(1),
          putAssets: { keep: png(2), 'old-f': png(3) },
        });
      },
      (works) =>
        works.save('p1', 'movie', {
          id: 'm1',
          data: movieData(['keep', 'new-g'], 'fast'),
          thumbnail: png(9),
          putAssets: { 'new-g': png(8) },
          removeAssets: ['old-f'],
        }),
      async () => {
        const reopened = store().works;
        expect(await listedIds(reopened, 'saved')).toEqual(['m1']);
        const snap = await readSnapshot(reopened, 'm1');
        expect([
          { id: 'm1', speed: 'slow', thumb: 1, frames: { keep: 2, 'old-f': 3 } },
          { id: 'm1', speed: 'fast', thumb: 9, frames: { keep: 2, 'new-g': 8 } },
        ]).toContainEqual(snap);
        // Recovery twice is safe.
        expect(await readSnapshot(store().works, 'm1')).toEqual(snap);
      },
    );
    expect(steps).toBeGreaterThan(5);
  });

  it('copy (finding 6): leaves destination absent or complete, and retry succeeds', async () => {
    const steps = await atEveryStep(
      mode,
      async () => {
        await store().works.save('p1', 'movie', {
          id: 'src',
          data: movieData(['f1', 'f2'], 'medium'),
          thumbnail: png(5),
          putAssets: { f1: png(51), f2: png(52) },
        });
      },
      (works) => works.copy('p1', 'movie', 'src', 'dst'),
      async () => {
        const reopened = store().works;
        const ids = await listedIds(reopened, 'saved');
        expect(ids).toContain('src');
        expect(await readSnapshot(reopened, 'src')).toEqual({
          id: 'src',
          speed: 'medium',
          thumb: 5,
          frames: { f1: 51, f2: 52 },
        });
        const dstSnap = ids.includes('dst') ? await readSnapshot(reopened, 'dst') : null;
        expect([null, { id: 'dst', speed: 'medium', thumb: 5, frames: { f1: 51, f2: 52 } }]).toContainEqual(dstSnap);
        // Retry copy to the same destination must always leave a complete copy.
        await reopened.copy('p1', 'movie', 'src', 'dst');
        expect(await readSnapshot(reopened, 'dst')).toEqual({
          id: 'dst',
          speed: 'medium',
          thumb: 5,
          frames: { f1: 51, f2: 52 },
        });
      },
    );
    expect(steps).toBeGreaterThan(4);
  });

  it.each([
    ['trash', 'saved', 'trash'],
    ['restore', 'trash', 'saved'],
  ] as const)('%s: keeps work whole in exactly one place and retry works', async (action, from, to) => {
    const steps = await atEveryStep(
      mode,
      async () => {
        const { works } = store();
        await works.save('p1', 'movie', {
          id: 'm1',
          data: movieData(['f1'], 'slow'),
          thumbnail: png(7),
          putAssets: { f1: png(77) },
        });
        if (from === 'trash') await works.trash('p1', 'movie', 'm1');
      },
      (works) => works[action]('p1', 'movie', 'm1'),
      async () => {
        const reopened = store().works;
        const inFrom = await listedIds(reopened, from);
        const inTo = await listedIds(reopened, to);
        expect([...inFrom, ...inTo]).toEqual(['m1']);
        expect(await readSnapshot(reopened, 'm1')).toEqual({
          id: 'm1',
          speed: 'slow',
          thumb: 7,
          frames: { f1: 77 },
        });
        const moved = inFrom.length === 1 ? await reopened[action]('p1', 'movie', 'm1').then(() => true) : false;
        expect(moved ? await listedIds(reopened, to) : await listedIds(reopened, to)).toEqual(['m1']);
      },
    );
    expect(steps).toBeGreaterThan(1);
  });

  it('purge: keeps work whole in trash or deleted and retry works', async () => {
    const steps = await atEveryStep(
      mode,
      async () => {
        const { works } = store();
        await works.save('p1', 'movie', {
          id: 'm1',
          data: movieData(['f1'], 'slow'),
          thumbnail: png(4),
          putAssets: { f1: png(44) },
        });
        await works.trash('p1', 'movie', 'm1');
      },
      (works) => works.purge('p1', 'movie', 'm1'),
      async () => {
        const reopened = store().works;
        const inTrash = await listedIds(reopened, 'trash');
        const inDeleted = await listedIds(reopened, 'deleted');
        expect([...inTrash, ...inDeleted]).toEqual(['m1']);
        expect(await readSnapshot(reopened, 'm1')).toEqual({
          id: 'm1',
          speed: 'slow',
          thumb: 4,
          frames: { f1: 44 },
        });
        const purged = inTrash.length === 1 ? await reopened.purge('p1', 'movie', 'm1').then(() => true) : false;
        expect(purged ? await listedIds(reopened, 'deleted') : await listedIds(reopened, 'deleted')).toEqual(['m1']);
      },
    );
    expect(steps).toBeGreaterThan(2);
  });
});

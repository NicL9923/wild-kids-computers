// @vitest-environment node
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFileStore } from '../../electron/main/fileStore.ts';
import type { BridgeResult, ProfileWorks } from '../app/session/sessionStore.ts';
import { createRandom } from '../core/activityKit/random.ts';
import { createScope } from '../core/activityKit/scope.ts';
import { BridgeError, type SaveWorkInput, type WorkStore, type WorkSummary } from '../core/platform/bridge.ts';
import type { WorkKind, WorkPlace } from '../core/platform/names.ts';
import { parseWorkData, type BookWorkData } from '../core/storage/works.ts';
import { WorkDraftController, type WorkDraftAdapter } from '../features/paint-studio/works/workDraftController.ts';
import { createBrowserBridge } from './browserBridge.ts';
import { createFakeIdb, stubFakeKeyRange } from './testing/fakeIndexedDb.ts';

const PNG_HEAD = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const assetBytes = (tag: number) => Uint8Array.from([...PNG_HEAD, tag & 0xff, (tag >> 8) & 0xff, 1, 2]);
const THUMB = assetBytes(99);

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

function fakeScheduler() {
  return {
    monotonic: () => 0,
    now: () => 0,
    setTimeout: () => () => undefined,
    setInterval: () => () => undefined,
    requestFrame: () => () => undefined,
  };
}

interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function toBridgeError(error: unknown): BridgeError {
  return error instanceof BridgeError ? error : new BridgeError('io', String(error));
}

function makeBookAdapter(): WorkDraftAdapter<'book', BookWorkData> {
  return {
    kind: 'book',
    createEmpty: () => ({
      version: 1,
      kind: 'book',
      title: '',
      author: '',
      pages: [{ id: 'p1', pictureAsset: null, text: '' }],
    }),
    hasContent: (data) =>
      data.title.trim().length > 0 ||
      data.author.trim().length > 0 ||
      data.pages.some((p) => p.pictureAsset !== null || p.text.trim().length > 0),
    liveAssets: (data) => data.pages.flatMap((p) => (p.pictureAsset === null ? [] : [p.pictureAsset])),
    fromLoaded: (parsed, assets) => ({ data: parsed, assets }),
    prepareSave: async ({ data, assets, putAssetIds }) => {
      const putAssets: Record<string, Uint8Array> = {};
      for (const id of putAssetIds) {
        const bytes = assets.get(id);
        if (bytes === undefined) throw new Error(`Missing bytes for ${id}`);
        putAssets[id] = bytes;
      }
      return {
        data: JSON.stringify(data),
        thumbnail: THUMB,
        putAssets,
      };
    },
  };
}

interface StoreHarness {
  readonly works: WorkStore;
  readonly cleanup: () => Promise<void>;
}

async function openElectron(): Promise<StoreHarness> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'wkc-interleave-'));
  let clock = 1_700_000_000_000;
  const store = createFileStore(root, { now: () => (clock += 10) });
  return {
    works: store.works,
    cleanup: () => rm(root, { recursive: true, force: true }),
  };
}

async function openBrowser(): Promise<StoreHarness> {
  stubFakeKeyRange();
  let clock = 1_700_000_000_000;
  const fakeDb = createFakeIdb();
  const bridge = createBrowserBridge({
    indexedDB: fakeDb.factory,
    window: fakeWindow(),
    appVersion: '0.5.0-test',
    now: () => (clock += 10),
  });
  return {
    works: bridge.works,
    cleanup: async () => undefined,
  };
}

interface FaultyWorks {
  readonly profileWorks: ProfileWorks;
  readonly assetMismatchErrors: string[];
  readonly pendingLateSaves: Array<{ run: () => Promise<void> }>;
  readonly pendingTrashes: Array<{ run: () => Promise<void> }>;
  nextSaveMode: 'ok' | 'timeout-land-later' | 'timeout-never-land';
  holdNextTrash: boolean;
  drainLateSaves: () => Promise<void>;
  drainTrashes: () => Promise<void>;
}

function recordAssetMismatch(target: string[], error: unknown): void {
  const msg = error instanceof Error ? error.message : String(error);
  if (/unreferenced asset|Missing referenced asset/i.test(msg)) target.push(msg);
}

function wrapWithFaults(real: WorkStore, pid: string): FaultyWorks {
  const assetMismatchErrors: string[] = [];
  const pendingLateSaves: Array<{ run: () => Promise<void> }> = [];
  const pendingTrashes: Array<{ run: () => Promise<void> }> = [];
  // Matches sessionStore's FIFO queue: a timed-out write lands before later writes commit.
  let writeTail = Promise.resolve();
  const enqueueReal = <T>(fn: () => Promise<T>): Promise<T> => {
    const next = writeTail.then(fn, fn);
    writeTail = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  };
  const drainLate = async () => {
    while (pendingLateSaves.length > 0) {
      const item = pendingLateSaves.shift();
      if (item !== undefined) await item.run();
    }
    await writeTail;
  };

  const state: FaultyWorks = {
    assetMismatchErrors,
    pendingLateSaves,
    pendingTrashes,
    nextSaveMode: 'ok',
    holdNextTrash: false,
    drainLateSaves: drainLate,
    async drainTrashes() {
      while (pendingTrashes.length > 0) {
        const item = pendingTrashes.shift();
        if (item !== undefined) await item.run();
      }
      await writeTail;
    },
    profileWorks: {
      profileId: pid,
      list: async (kind: WorkKind, place: WorkPlace) => {
        try {
          return { ok: true, value: await enqueueReal(() => real.list(pid, kind, place)) };
        } catch (error) {
          return { ok: false, error: toBridgeError(error) };
        }
      },
      readData: async (kind: WorkKind, id: string) => {
        try {
          return { ok: true, value: await enqueueReal(() => real.readData(pid, kind, id)) };
        } catch (error) {
          return { ok: false, error: toBridgeError(error) };
        }
      },
      readThumbnail: async (kind: WorkKind, id: string) => {
        try {
          return { ok: true, value: await enqueueReal(() => real.readThumbnail(pid, kind, id)) };
        } catch (error) {
          return { ok: false, error: toBridgeError(error) };
        }
      },
      listAssets: async (kind: WorkKind, id: string) => {
        try {
          return { ok: true, value: await enqueueReal(() => real.listAssets(pid, kind, id)) };
        } catch (error) {
          return { ok: false, error: toBridgeError(error) };
        }
      },
      readAsset: async (kind: WorkKind, id: string, assetId: string) => {
        try {
          return { ok: true, value: await enqueueReal(() => real.readAsset(pid, kind, id, assetId)) };
        } catch (error) {
          return { ok: false, error: toBridgeError(error) };
        }
      },
      save: async (kind: WorkKind, input: SaveWorkInput): Promise<BridgeResult<WorkSummary>> => {
        const mode = state.nextSaveMode;
        state.nextSaveMode = 'ok';
        const cloned: SaveWorkInput = {
          ...(input.id !== undefined ? { id: input.id } : {}),
          data: input.data,
          thumbnail: input.thumbnail.slice(),
          ...(input.putAssets === undefined
            ? {}
            : {
                putAssets: Object.fromEntries(Object.entries(input.putAssets).map(([k, v]) => [k, v.slice()])),
              }),
        };
        if (mode === 'timeout-never-land') {
          return { ok: false, error: new BridgeError('io', 'simulated timeout (dropped)') };
        }
        if (mode === 'timeout-land-later') {
          pendingLateSaves.push({
            run: async () => {
              try {
                await enqueueReal(() => real.save(pid, kind, cloned));
              } catch (error) {
                recordAssetMismatch(assetMismatchErrors, error);
              }
            },
          });
          return { ok: false, error: new BridgeError('io', 'simulated timeout (lands late)') };
        }
        // Any prior timed-out write in the real FIFO queue lands before this newer write.
        await drainLate();
        try {
          const summary = await enqueueReal(() => real.save(pid, kind, cloned));
          return { ok: true, value: summary };
        } catch (error) {
          recordAssetMismatch(assetMismatchErrors, error);
          return { ok: false, error: toBridgeError(error) };
        }
      },
      copy: async (kind: WorkKind, id: string, destinationId?: string) => {
        try {
          return { ok: true, value: await enqueueReal(() => real.copy(pid, kind, id, destinationId)) };
        } catch (error) {
          return { ok: false, error: toBridgeError(error) };
        }
      },
      trash: async (kind: WorkKind, id: string, deletionId?: string) => {
        if (state.holdNextTrash) {
          state.holdNextTrash = false;
          const gate = deferred<BridgeResult<void>>();
          pendingTrashes.push({
            run: async () => {
              try {
                await enqueueReal(() => real.trash(pid, kind, id, deletionId));
                gate.resolve({ ok: true, value: undefined });
              } catch (error) {
                gate.resolve({ ok: false, error: toBridgeError(error) });
              }
            },
          });
          return gate.promise;
        }
        try {
          await enqueueReal(() => real.trash(pid, kind, id, deletionId));
          return { ok: true, value: undefined };
        } catch (error) {
          return { ok: false, error: toBridgeError(error) };
        }
      },
      restore: async (kind: WorkKind, id: string) => {
        try {
          return { ok: true, value: await enqueueReal(() => real.restore(pid, kind, id)) };
        } catch (error) {
          return { ok: false, error: toBridgeError(error) };
        }
      },
      purge: async (kind: WorkKind, id: string, deletionId?: string) => {
        try {
          await enqueueReal(() => real.purge(pid, kind, id, deletionId));
          return { ok: true, value: undefined };
        } catch (error) {
          return { ok: false, error: toBridgeError(error) };
        }
      },
    },
  };
  return state;
}

describe.each([
  ['electron fileStore', openElectron],
  ['browser indexedDB v3', openBrowser],
])('seeded real-store interleaving (%s)', (_label, open) => {
  const cleanups: Array<() => Promise<void>> = [];
  afterEach(async () => {
    while (cleanups.length > 0) await cleanups.pop()?.();
  });

  it('reproduces and passes finding 1, 3, and 4 sequences against the real store', async () => {
    const h = await open();
    cleanups.push(h.cleanup);
    const faulty = wrapWithFaults(h.works, 'p1');
    let seq = 1;
    const controller = new WorkDraftController({
      works: faulty.profileWorks,
      adapter: makeBookAdapter(),
      scope: createScope(fakeScheduler()),
      initialId: null,
      newId: () => `seq-${seq++}`,
    });
    controller.activate();

    // Finding 1: save book with pic, time out, let it land late, clear pic, change title, save again.
    faulty.nextSaveMode = 'timeout-land-later';
    controller.edit((d) => ({ ...d, title: 'With pic', pages: [{ id: 'p1', pictureAsset: 'pic', text: '' }] }), {
      putAssets: { pic: assetBytes(7) },
    });
    expect(await controller.flush()).toBe(false);
    await faulty.drainLateSaves();

    controller.edit((d) => ({ ...d, title: 'Cleared', pages: [{ id: 'p1', pictureAsset: null, text: '' }] }));
    expect(await controller.flush()).toBe(true);
    expect(faulty.assetMismatchErrors).toEqual([]);
    const parsed = parseWorkData('book', await h.works.readData('p1', 'book', 'seq-1'));
    expect(parsed.ok && parsed.value.title).toBe('Cleared');
    expect(await h.works.listAssets('p1', 'book', 'seq-1')).toEqual([]);

    // Finding 3: new book, first save times out and lands late, erase title -> still pending until reconciled.
    expect(await controller.newWork()).toBe(true);
    faulty.nextSaveMode = 'timeout-land-later';
    controller.edit((d) => ({ ...d, title: 'Temporary' }));
    expect(await controller.flush()).toBe(false);
    await faulty.drainLateSaves();
    controller.edit((d) => ({ ...d, title: '' }));
    expect(controller.hasPendingChanges()).toBe(true);
    expect(await controller.flush()).toBe(true);
    const cleared = parseWorkData('book', await h.works.readData('p1', 'book', 'seq-2'));
    expect(cleared.ok && cleared.value.title).toBe('');

    // Finding 4: trash active work, hold reply, start new draft, then resolve deletion.
    expect(await controller.openWork('seq-1')).toBe(true);
    faulty.holdNextTrash = true;
    const trashP = controller.trashWork('seq-1', 'del-1');
    await vi.waitFor(() => expect(controller.snapshot).toMatchObject({ status: 'ready', id: 'seq-1', deleting: true }));
    expect(await controller.newWork()).toBe(true);
    expect(controller.snapshot).toMatchObject({ status: 'ready', id: 'seq-3' });
    await faulty.drainTrashes();
    expect(await trashP).toEqual({ ok: true, detached: false });
    expect((await h.works.list('p1', 'book', 'trash')).items.map((w) => w.id)).toEqual(['seq-1']);
    expect((await h.works.list('p1', 'book', 'saved')).items.map((w) => w.id)).toEqual(['seq-2']);
  });

  it(
    'maintains invariants across seeded timeouts, late writes, dismissed imports, and hanging deletes',
    { timeout: 30_000 },
    async () => {
      const rng = createRandom(20261225);
      const runs = 30;
      const stepsPerRun = 18;

      for (let run = 0; run < runs; run += 1) {
        const h = await open();
        cleanups.push(h.cleanup);
        const faulty = wrapWithFaults(h.works, 'p1');
        let idSeq = 1;
        let assetSeq = 1;
        const originByWork = new Map<string, string>();
        const originOf = (id: string) => originByWork.get(id) ?? id;
        const controller = new WorkDraftController({
          works: faulty.profileWorks,
          adapter: makeBookAdapter(),
          scope: createScope(fakeScheduler()),
          initialId: null,
          newId: () => `r${run}-w${idSeq++}`,
        });
        controller.activate();

        const dismissedImportRejections: boolean[] = [];
        const quietMismatches: string[] = [];
        const crossDraftLeaks: string[] = [];

        for (let step = 0; step < stepsPerRun; step += 1) {
          const roll = Math.floor(rng.next() * 8);
          const snap = controller.snapshot;

          if (roll === 0) {
            // Edit title (or clear it to test finding 3).
            if (snap.status === 'ready') {
              const title = rng.next() < 0.25 ? '' : `${originOf(snap.id)}:s${step}`;
              controller.edit((d) => ({ ...d, title }));
            }
          } else if (roll === 1) {
            // Add/replace or clear picture asset.
            if (snap.status === 'ready') {
              if (rng.next() < 0.5) {
                const aid = `a-${assetSeq++}`;
                controller.edit((d) => ({ ...d, pages: [{ id: 'p1', pictureAsset: aid, text: '' }] }), {
                  putAssets: { [aid]: assetBytes(assetSeq) },
                });
              } else {
                controller.edit((d) => ({ ...d, pages: [{ id: 'p1', pictureAsset: null, text: '' }] }));
              }
            }
          } else if (roll === 2) {
            // Save with possible timeout (lands later OR never lands).
            const modeRoll = rng.next();
            faulty.nextSaveMode =
              modeRoll < 0.35 ? 'timeout-land-later' : modeRoll < 0.55 ? 'timeout-never-land' : 'ok';
            await controller.flush();
            if (rng.next() < 0.5) await faulty.drainLateSaves();
          } else if (roll === 3) {
            // Dismissed import simulation: capture token, edit, then verify replace is refused.
            if (snap.status === 'ready') {
              const importToken = snap.token;
              controller.edit((d) => ({ ...d, title: `${originOf(snap.id)}:s${step}imp` }));
              const replaced = controller.startDraftWith(
                { ...makeBookAdapter().createEmpty(), title: 'WRONG-IMPORT' },
                { expectedToken: importToken, requireClean: true },
              );
              if (replaced) dismissedImportRejections.push(replaced);
            }
          } else if (roll === 4) {
            // Hanging deletion followed by continuing with New or editing.
            if (snap.status === 'ready' && snap.persisted) {
              faulty.holdNextTrash = rng.next() < 0.5;
              const tp = controller.trashWork(snap.id, `del-${run}-${step}`);
              if (rng.next() < 0.5) await controller.newWork();
              const deletion = { done: false };
              void tp.finally(() => {
                deletion.done = true;
              });
              while (!deletion.done) {
                await faulty.drainTrashes();
                await new Promise<void>((resolve) => {
                  setImmediate(resolve);
                });
              }
              await tp;
            }
          } else if (roll === 5) {
            // Copy active work.
            if (snap.status === 'ready' && snap.persisted) {
              const copyId = `r${run}-c${idSeq++}`;
              const res = await controller.copyWork(snap.id, copyId);
              if (res.ok) originByWork.set(copyId, originOf(snap.id));
            }
          } else if (roll === 6) {
            // Switch to an existing saved work or a fresh draft.
            const listed = await h.works.list('p1', 'book', 'saved');
            if (listed.items.length > 0 && rng.next() < 0.5) {
              const pick = listed.items[Math.floor(rng.next() * listed.items.length)];
              if (pick !== undefined) await controller.openWork(pick.id);
            } else {
              await controller.newWork();
            }
          } else {
            // Quiet point check: settle pending late writes & deletes, flush, and record any mismatch.
            await faulty.drainLateSaves();
            await faulty.drainTrashes();
            const ok = await controller.flush();
            const after = controller.snapshot;
            if (ok && after.status === 'ready' && after.persisted) {
              const storedData = parseWorkData('book', await h.works.readData('p1', 'book', after.id));
              if (!storedData.ok) {
                quietMismatches.push(`run ${run} step ${step}: invalid stored data`);
              } else if (storedData.value.title !== after.data.title) {
                quietMismatches.push(
                  `run ${run} step ${step}: title ${JSON.stringify(storedData.value.title)} !== ${JSON.stringify(after.data.title)}`,
                );
              } else if (JSON.stringify(storedData.value.pages) !== JSON.stringify(after.data.pages)) {
                quietMismatches.push(`run ${run} step ${step}: pages mismatch`);
              }
              const storedAssets = await h.works.listAssets('p1', 'book', after.id);
              const expectedAssets = [...makeBookAdapter().liveAssets(after.data)].toSorted();
              if (JSON.stringify(storedAssets) !== JSON.stringify(expectedAssets)) {
                quietMismatches.push(
                  `run ${run} step ${step}: assets ${storedAssets.join(',')} !== ${expectedAssets.join(',')}`,
                );
              }
              for (const aid of expectedAssets) {
                const storedBytes = await h.works.readAsset('p1', 'book', after.id, aid);
                const screenBytes = after.assets.get(aid);
                if (screenBytes === undefined || !storedBytes.every((b, i) => b === screenBytes[i])) {
                  quietMismatches.push(`run ${run} step ${step}: asset ${aid} bytes mismatch`);
                }
              }
            }
          }
        }

        // Final quiet point after draining everything.
        await faulty.drainLateSaves();
        await faulty.drainTrashes();
        const ok = await controller.flush();
        const finalSnap = controller.snapshot;
        if (finalSnap.status === 'ready' && finalSnap.persisted) {
          const storedData = parseWorkData('book', await h.works.readData('p1', 'book', finalSnap.id));
          if (!storedData.ok || JSON.stringify(storedData.value) !== JSON.stringify(finalSnap.data)) {
            quietMismatches.push(`run ${run} final: stored data mismatch`);
          }
          const storedAssets = await h.works.listAssets('p1', 'book', finalSnap.id);
          const expectedAssets = [...makeBookAdapter().liveAssets(finalSnap.data)].toSorted();
          if (JSON.stringify(storedAssets) !== JSON.stringify(expectedAssets)) {
            quietMismatches.push(`run ${run} final: asset list mismatch`);
          }
        }

        // Every saved work carries its own origin tag, never another draft's.
        const saved = await h.works.list('p1', 'book', 'saved');
        for (const item of saved.items) {
          const parsed = parseWorkData('book', await h.works.readData('p1', 'book', item.id));
          if (!parsed.ok) {
            crossDraftLeaks.push(`run ${run} ${item.id}: invalid`);
          } else if (parsed.value.title !== '' && !parsed.value.title.startsWith(`${originOf(item.id)}:`)) {
            crossDraftLeaks.push(`run ${run} ${item.id}: ${parsed.value.title}`);
          }
        }
        expect(ok).toBe(true);
        expect(saved.unreadable).toBe(0);
        expect(dismissedImportRejections).toEqual([]);
        expect(faulty.assetMismatchErrors).toEqual([]);
        expect(quietMismatches).toEqual([]);
        expect(crossDraftLeaks).toEqual([]);
        await h.cleanup();
        cleanups.pop();
      }
    },
  );
});

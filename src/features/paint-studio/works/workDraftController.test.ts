import { describe, expect, it, vi } from 'vitest';
import type { BridgeResult, ProfileWorks } from '../../../app/session/sessionStore.ts';
import { createRandom } from '../../../core/activityKit/random.ts';
import { createScope } from '../../../core/activityKit/scope.ts';
import { BridgeError, type SaveWorkInput, type WorkSummary } from '../../../core/platform/bridge.ts';
import type { WorkKind, WorkPlace } from '../../../core/platform/names.ts';
import { parseWorkData, resolveWorkAssets, type BookWorkData } from '../../../core/storage/works.ts';
import { WorkDraftController, type WorkDraftAdapter } from './workDraftController.ts';

interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
  readonly reject: (reason: unknown) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function fakeScheduler() {
  let nextId = 1;
  let nowMs = 0;
  const timers = new Map<number, { at: number; fn: () => void }>();
  return {
    monotonic: () => nowMs,
    now: () => nowMs,
    setTimeout: (fn: () => void, ms: number) => {
      const id = nextId++;
      timers.set(id, { at: nowMs + ms, fn });
      return () => {
        timers.delete(id);
      };
    },
    setInterval: (fn: () => void, ms: number) => {
      const id = nextId++;
      timers.set(id, { at: nowMs + ms, fn });
      return () => {
        timers.delete(id);
      };
    },
    requestFrame: () => () => undefined,
    advance(ms: number) {
      nowMs += ms;
      const due = [...timers.entries()].filter(([, t]) => t.at <= nowMs).toSorted((a, b) => a[1].at - b[1].at);
      for (const [id, entry] of due) {
        timers.delete(id);
        entry.fn();
      }
    },
  };
}

interface StoredWork {
  data: string;
  thumbnail: Uint8Array;
  assets: Map<string, Uint8Array>;
  place: WorkPlace;
  updatedAt: number;
}

class FakeWorksStore {
  readonly stored = new Map<string, StoredWork>();
  readonly saveCalls: Array<{
    input: SaveWorkInput;
    gate: Deferred<BridgeResult<WorkSummary>>;
    applied: boolean;
  }> = [];
  readonly readDataGates: Array<{ id: string; gate: Deferred<BridgeResult<string>> }> = [];
  readonly readAssetGates: Array<{ id: string; assetId: string; gate: Deferred<BridgeResult<Uint8Array>> }> = [];
  readonly trashGates: Array<{ id: string; gate: Deferred<BridgeResult<void>> }> = [];

  holdSaves = false;
  holdReads = false;
  holdTrash = false;
  failNextReadData: BridgeError | null = null;
  failReadAssetIds = new Set<string>();
  failNextSave: BridgeError | null = null;
  failNextTrash: BridgeError | null = null;
  private tick = 1;

  seedBook(id: string, data: BookWorkData, assets: Record<string, Uint8Array> = {}): void {
    this.stored.set(id, {
      data: JSON.stringify(data),
      thumbnail: new Uint8Array([1, 2, 3]),
      assets: new Map(Object.entries(assets)),
      place: 'saved',
      updatedAt: this.tick++,
    });
  }

  commitSave(input: SaveWorkInput): WorkSummary {
    const id = input.id ?? `generated-${this.tick++}`;
    const existing = this.stored.get(id);
    const putAssets = input.putAssets ?? {};
    const plan = resolveWorkAssets('book', input.data, existing?.assets.keys() ?? [], Object.keys(putAssets));
    if (!plan.ok) {
      throw new BridgeError(plan.reason === 'too-large' ? 'too-large' : 'invalid-argument', plan.detail);
    }
    const assets = new Map<string, Uint8Array>();
    for (const assetId of plan.assets) {
      const put = putAssets[assetId];
      if (put !== undefined) {
        assets.set(assetId, new Uint8Array(put));
      } else {
        const kept = existing?.assets.get(assetId);
        if (kept !== undefined) assets.set(assetId, new Uint8Array(kept));
      }
    }
    const updatedAt = this.tick++;
    this.stored.set(id, {
      data: input.data,
      thumbnail: new Uint8Array(input.thumbnail),
      assets,
      place: 'saved',
      updatedAt,
    });
    return { kind: 'book', id, updatedAt };
  }

  asProfileWorks(): ProfileWorks {
    return {
      profileId: 'p1',
      list: async (_kind: WorkKind, place: WorkPlace) => ({
        ok: true,
        value: {
          items: [...this.stored.entries()]
            .filter(([, entry]) => entry.place === place)
            .map(([id, entry]) => ({ kind: 'book' as const, id, updatedAt: entry.updatedAt })),
          unreadable: 0,
        },
      }),
      readData: async (_kind: WorkKind, id: string) => {
        if (this.failNextReadData !== null) {
          const err = this.failNextReadData;
          this.failNextReadData = null;
          return { ok: false, error: err };
        }
        const entry = this.stored.get(id);
        const result: BridgeResult<string> =
          entry === undefined || entry.place !== 'saved'
            ? { ok: false, error: new BridgeError('not-found', `missing ${id}`) }
            : { ok: true, value: entry.data };
        if (this.holdReads) {
          const gate = deferred<BridgeResult<string>>();
          this.readDataGates.push({ id, gate });
          return gate.promise;
        }
        return result;
      },
      readThumbnail: async (_kind: WorkKind, id: string) => {
        const entry = this.stored.get(id);
        if (entry === undefined) return { ok: false, error: new BridgeError('not-found', id) };
        return { ok: true, value: new Uint8Array(entry.thumbnail) };
      },
      listAssets: async (_kind: WorkKind, id: string) => {
        const entry = this.stored.get(id);
        if (entry === undefined) return { ok: false, error: new BridgeError('not-found', id) };
        return { ok: true, value: [...entry.assets.keys()] };
      },
      readAsset: async (_kind: WorkKind, id: string, assetId: string) => {
        if (this.failReadAssetIds.has(assetId)) {
          return { ok: false, error: new BridgeError('io', `read failed ${assetId}`) };
        }
        const entry = this.stored.get(id);
        const bytes = entry?.assets.get(assetId);
        const result: BridgeResult<Uint8Array> =
          bytes === undefined
            ? { ok: false, error: new BridgeError('not-found', `${id}/${assetId}`) }
            : { ok: true, value: new Uint8Array(bytes) };
        if (this.holdReads) {
          const gate = deferred<BridgeResult<Uint8Array>>();
          this.readAssetGates.push({ id, assetId, gate });
          return gate.promise;
        }
        return result;
      },
      save: async (_kind: WorkKind, input: SaveWorkInput) => {
        const gate = deferred<BridgeResult<WorkSummary>>();
        const record = { input, gate, applied: false };
        this.saveCalls.push(record);
        if (this.holdSaves) {
          return gate.promise;
        }
        if (this.failNextSave !== null) {
          const err = this.failNextSave;
          this.failNextSave = null;
          return { ok: false, error: err };
        }
        const summary = this.commitSave(input);
        record.applied = true;
        return { ok: true, value: summary };
      },
      copy: async (_kind: WorkKind, id: string, destinationId?: string) => {
        const source = this.stored.get(id);
        if (source === undefined || source.place !== 'saved') {
          return { ok: false, error: new BridgeError('not-found', id) };
        }
        const dest = destinationId ?? `copy-${this.tick++}`;
        const updatedAt = this.tick++;
        this.stored.set(dest, {
          data: source.data,
          thumbnail: new Uint8Array(source.thumbnail),
          assets: new Map([...source.assets.entries()].map(([k, v]) => [k, new Uint8Array(v)])),
          place: 'saved',
          updatedAt,
        });
        return { ok: true, value: { kind: 'book', id: dest, updatedAt } };
      },
      trash: async (_kind: WorkKind, id: string) => {
        if (this.holdTrash) {
          const gate = deferred<BridgeResult<void>>();
          this.trashGates.push({ id, gate });
          return gate.promise;
        }
        if (this.failNextTrash !== null) {
          const err = this.failNextTrash;
          this.failNextTrash = null;
          return { ok: false, error: err };
        }
        const entry = this.stored.get(id);
        if (entry === undefined || entry.place !== 'saved') {
          return { ok: false, error: new BridgeError('not-found', id) };
        }
        entry.place = 'trash';
        return { ok: true, value: undefined };
      },
      restore: async (_kind: WorkKind, id: string) => {
        const entry = this.stored.get(id);
        if (entry === undefined || entry.place !== 'trash') {
          return { ok: false, error: new BridgeError('not-found', id) };
        }
        entry.place = 'saved';
        return { ok: true, value: { kind: 'book', id, updatedAt: entry.updatedAt } };
      },
      purge: async () => ({ ok: true, value: undefined }),
    };
  }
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
        thumbnail: new Uint8Array([9, 8, 7]),
        putAssets,
      };
    },
  };
}

function readStoredBook(store: FakeWorksStore, id: string): BookWorkData {
  const entry = store.stored.get(id);
  if (entry === undefined) throw new Error(`No stored book ${id}`);
  const parsed = parseWorkData('book', entry.data);
  if (!parsed.ok) throw new Error(`Invalid stored book ${id}`);
  return parsed.value;
}

describe('WorkDraftController', () => {
  it('finding 1: waits for A to flush before opening B and ignores late saves from A', async () => {
    const store = new FakeWorksStore();
    store.seedBook('book-a', {
      version: 1,
      kind: 'book',
      title: 'A start',
      author: 'Sam',
      pages: [{ id: 'p1', pictureAsset: null, text: '' }],
    });
    store.seedBook('book-b', {
      version: 1,
      kind: 'book',
      title: 'B start',
      author: 'Ada',
      pages: [{ id: 'p1', pictureAsset: null, text: '' }],
    });

    const scheduler = fakeScheduler();
    const scope = createScope(scheduler);
    const controller = new WorkDraftController({
      works: store.asProfileWorks(),
      adapter: makeBookAdapter(),
      scope,
      initialId: 'book-a',
    });
    controller.activate();
    await vi.waitFor(() => expect(controller.snapshot.status).toBe('ready'));

    // Edit A and start saving A while holding the write.
    store.holdSaves = true;
    controller.edit((d) => ({ ...d, title: 'A edited' }));
    const saveA = controller.flush();
    await vi.waitFor(() => expect(store.saveCalls).toHaveLength(1));

    // Request opening B while A is still saving. B must wait for A to finish.
    const openB = controller.openWork('book-b');
    await Promise.resolve();
    expect(controller.snapshot).toMatchObject({ status: 'ready', id: 'book-a' });

    // Finish A's save -> now B opens cleanly.
    const callA = store.saveCalls[0];
    if (callA === undefined) throw new Error('expected save call');
    callA.gate.resolve({ ok: true, value: store.commitSave(callA.input) });
    expect(await saveA).toBe(true);
    expect(await openB).toBe(true);
    expect(controller.snapshot).toMatchObject({ status: 'ready', id: 'book-b' });

    // Edit B and save: must write to book-b and leave book-a intact.
    store.holdSaves = false;
    controller.edit((d) => ({ ...d, title: 'B edited' }));
    expect(await controller.flush()).toBe(true);
    expect(readStoredBook(store, 'book-a').title).toBe('A edited');
    expect(readStoredBook(store, 'book-b').title).toBe('B edited');

    // Late save completion defense: if a draft is replaced while an old save is in flight,
    // the old save's completion must NOT touch the new draft's id, state, or saveFailed flag.
    store.holdSaves = true;
    controller.edit((d) => ({ ...d, title: 'B before force' }));
    const staleFlush = controller.flush();
    await vi.waitFor(() => expect(store.saveCalls).toHaveLength(3));
    controller.startDraftWith({
      version: 1,
      kind: 'book',
      title: 'C fresh',
      author: '',
      pages: [{ id: 'p1', pictureAsset: null, text: '' }],
    });
    const freshId = controller.snapshot.status === 'ready' ? controller.snapshot.id : '';
    const staleCall = store.saveCalls[2];
    if (staleCall === undefined) throw new Error('expected stale save call');
    staleCall.gate.resolve({ ok: false, error: new BridgeError('io', 'late fail') });
    expect(await staleFlush).toBe(false);
    expect(controller.snapshot).toMatchObject({ status: 'ready', id: freshId, saveFailed: false });
  });

  it('finding 1: flushes before copying the open work so the copy includes unsaved edits', async () => {
    const store = new FakeWorksStore();
    store.seedBook('book-a', {
      version: 1,
      kind: 'book',
      title: 'Old title',
      author: '',
      pages: [{ id: 'p1', pictureAsset: null, text: '' }],
    });
    const controller = new WorkDraftController({
      works: store.asProfileWorks(),
      adapter: makeBookAdapter(),
      scope: createScope(fakeScheduler()),
      initialId: 'book-a',
    });
    controller.activate();
    await vi.waitFor(() => expect(controller.snapshot.status).toBe('ready'));

    controller.edit((d) => ({ ...d, title: 'New unsaved title' }));
    const copied = await controller.copyWork('book-a', 'book-copy');
    expect(copied.ok).toBe(true);
    expect(readStoredBook(store, 'book-copy').title).toBe('New unsaved title');
  });

  it('finding 2: tracks revisions per draft and drains edits made while a save is in flight', async () => {
    const store = new FakeWorksStore();
    const scheduler = fakeScheduler();
    const controller = new WorkDraftController({
      works: store.asProfileWorks(),
      adapter: makeBookAdapter(),
      scope: createScope(scheduler),
      initialId: null,
      newId: () => 'draft-1',
    });
    controller.activate();

    store.holdSaves = true;
    controller.edit((d) => ({ ...d, title: 'First' }));
    const flush1 = controller.flush();
    await vi.waitFor(() => expect(store.saveCalls).toHaveLength(1));

    // Edit again while save 1 is held.
    controller.edit((d) => ({ ...d, title: 'Second' }));
    const flush2 = controller.flush();

    // Release save 1 with intermediate title. flush1 MUST drain save 2 too!
    const call1 = store.saveCalls[0];
    if (call1 === undefined) throw new Error('expected call 1');
    call1.gate.resolve({ ok: true, value: store.commitSave(call1.input) });
    await vi.waitFor(() => expect(store.saveCalls).toHaveLength(2));
    expect(readStoredBook(store, 'draft-1').title).toBe('First');

    const call2 = store.saveCalls[1];
    if (call2 === undefined) throw new Error('expected call 2');
    call2.gate.resolve({ ok: true, value: store.commitSave(call2.input) });

    expect(await flush1).toBe(true);
    expect(await flush2).toBe(true);
    expect(readStoredBook(store, 'draft-1').title).toBe('Second');
    expect(controller.hasPendingChanges()).toBe(false);
  });

  it('finding 3: failed initial load never binds the requested id and supports retry or new draft', async () => {
    const store = new FakeWorksStore();
    store.seedBook('book-b', {
      version: 1,
      kind: 'book',
      title: 'Original',
      author: 'Sam',
      pages: [{ id: 'p1', pictureAsset: null, text: 'Keep me' }],
    });
    store.failNextReadData = new BridgeError('io', 'temporary error');

    const onLoadFailed = vi.fn<() => void>();
    let idCounter = 1;
    const controller = new WorkDraftController({
      works: store.asProfileWorks(),
      adapter: makeBookAdapter(),
      scope: createScope(fakeScheduler()),
      initialId: 'book-b',
      newId: () => `new-${idCounter++}`,
      onLoadFailed,
    });
    controller.activate();
    await vi.waitFor(() => expect(controller.snapshot.status).toBe('failed'));
    expect(onLoadFailed).toHaveBeenCalledTimes(1);
    expect(controller.snapshot).toMatchObject({ status: 'failed', requestedId: 'book-b' });

    // Editing while failed is rejected and cannot touch book-b.
    expect(controller.edit((d) => ({ ...d, title: 'Erase' }))).toBe(false);
    expect(await controller.flush()).toBe(true);
    expect(readStoredBook(store, 'book-b').title).toBe('Original');

    // Retry succeeds and binds book-b with its original data.
    expect(await controller.retryLoad()).toBe(true);
    expect(controller.snapshot).toMatchObject({ status: 'ready', id: 'book-b' });
    if (controller.snapshot.status !== 'ready') throw new Error('expected ready');
    expect(controller.snapshot.data.author).toBe('Sam');

    // Starting a new draft from a failed state allocates a fresh id, never book-b.
    store.failNextReadData = new BridgeError('io', 'fail again');
    expect(await controller.openWork('book-b')).toBe(false);
    expect(controller.snapshot.status).toBe('failed');
    expect(await controller.newWork()).toBe(true);
    expect(controller.snapshot).toMatchObject({ status: 'ready', id: 'new-1' });
  });

  it('finding 4: one failed asset read fails the entire load instead of dropping the picture', async () => {
    const store = new FakeWorksStore();
    store.seedBook(
      'book-art',
      {
        version: 1,
        kind: 'book',
        title: 'My Art',
        author: '',
        pages: [{ id: 'p1', pictureAsset: 'pic-1', text: '' }],
      },
      { 'pic-1': new Uint8Array([1, 2, 3, 4]) },
    );
    store.failReadAssetIds.add('pic-1');

    const controller = new WorkDraftController({
      works: store.asProfileWorks(),
      adapter: makeBookAdapter(),
      scope: createScope(fakeScheduler()),
      initialId: 'book-art',
    });
    controller.activate();
    await vi.waitFor(() => expect(controller.snapshot.status).toBe('failed'));
    expect(controller.edit((d) => ({ ...d, title: 'Overwrite' }))).toBe(false);
    expect(readStoredBook(store, 'book-art').pages[0]?.pictureAsset).toBe('pic-1');
  });

  it('finding 10: allocates one id before the first save attempt and reuses it on retries', async () => {
    const store = new FakeWorksStore();
    let seq = 1;
    const controller = new WorkDraftController({
      works: store.asProfileWorks(),
      adapter: makeBookAdapter(),
      scope: createScope(fakeScheduler()),
      initialId: null,
      newId: () => `book-${seq++}`,
    });
    controller.activate();
    expect(controller.snapshot).toMatchObject({ status: 'ready', id: 'book-1', persisted: false });

    store.failNextSave = new BridgeError('io', 'timeout after write');
    controller.edit((d) => ({ ...d, title: 'Draft 1' }));
    expect(await controller.flush()).toBe(false);
    expect(controller.snapshot).toMatchObject({ status: 'ready', id: 'book-1', saveFailed: true });

    controller.edit((d) => ({ ...d, title: 'Draft 2' }));
    expect(await controller.flush()).toBe(true);
    expect([...store.stored.keys()]).toEqual(['book-1']);
    expect(readStoredBook(store, 'book-1').title).toBe('Draft 2');
  });

  it('finding 11: trashing the active work flushes, blocks edits while trashing, detaches to a new id, and restore reopens it', async () => {
    const store = new FakeWorksStore();
    store.seedBook('book-a', {
      version: 1,
      kind: 'book',
      title: 'Start',
      author: '',
      pages: [{ id: 'p1', pictureAsset: null, text: '' }],
    });
    let seq = 1;
    const controller = new WorkDraftController({
      works: store.asProfileWorks(),
      adapter: makeBookAdapter(),
      scope: createScope(fakeScheduler()),
      initialId: 'book-a',
      newId: () => `fresh-${seq++}`,
    });
    controller.activate();
    await vi.waitFor(() => expect(controller.snapshot.status).toBe('ready'));

    controller.edit((d) => ({ ...d, title: 'Saved before trash' }));
    store.holdTrash = true;
    const trashPromise = controller.trashWork('book-a', 'del-1');
    await vi.waitFor(() => expect(store.trashGates).toHaveLength(1));

    // Flushing already saved latest edit before trash ran.
    expect(readStoredBook(store, 'book-a').title).toBe('Saved before trash');
    // Editing while trash is running is blocked so it can never target the trashed id.
    expect(controller.edit((d) => ({ ...d, title: 'Should be blocked' }))).toBe(false);

    const trashGate = store.trashGates[0];
    if (trashGate === undefined) throw new Error('expected trash gate');
    const existingBook = store.stored.get('book-a');
    if (existingBook === undefined) throw new Error('expected book-a');
    existingBook.place = 'trash';
    trashGate.gate.resolve({ ok: true, value: undefined });

    expect(await trashPromise).toEqual({ ok: true, detached: true });
    expect(controller.snapshot).toMatchObject({ status: 'ready', id: 'fresh-1', persisted: false });

    // Typing after trash writes to the fresh draft, never the trashed id.
    controller.edit((d) => ({ ...d, title: 'New book' }));
    expect(await controller.flush()).toBe(true);
    expect(readStoredBook(store, 'book-a').title).toBe('Saved before trash');
    expect(readStoredBook(store, 'fresh-1').title).toBe('New book');

    // Bring it back reopens book-a again!
    store.holdTrash = false;
    const restored = await controller.restoreWork('book-a');
    expect(restored).toMatchObject({ ok: true, reopened: true });
    expect(controller.snapshot).toMatchObject({ status: 'ready', id: 'book-a' });
  });

  it('keeps the child on screen when leaving fails to flush', async () => {
    const store = new FakeWorksStore();
    store.seedBook('book-a', {
      version: 1,
      kind: 'book',
      title: 'Keep',
      author: '',
      pages: [{ id: 'p1', pictureAsset: null, text: '' }],
    });
    const onSaveFailed = vi.fn<() => void>();
    const controller = new WorkDraftController({
      works: store.asProfileWorks(),
      adapter: makeBookAdapter(),
      scope: createScope(fakeScheduler()),
      initialId: 'book-a',
      onSaveFailed,
    });
    controller.activate();
    await vi.waitFor(() => expect(controller.snapshot.status).toBe('ready'));

    controller.edit((d) => ({ ...d, title: 'Unsaved' }));
    store.failNextSave = new BridgeError('storage-full', 'full');
    const action = vi.fn<() => void>();
    expect(await controller.leaveDraft(action)).toBe(false);
    expect(action).not.toHaveBeenCalled();
    expect(onSaveFailed).toHaveBeenCalledTimes(1);
    expect(controller.snapshot).toMatchObject({ status: 'ready', id: 'book-a', saveFailed: true });
    if (controller.snapshot.status !== 'ready') throw new Error('expected ready');
    expect(controller.snapshot.data.title).toBe('Unsaved');
  });

  it('tracks per-asset revisions and drains asset updates made during a save', async () => {
    const store = new FakeWorksStore();
    const controller = new WorkDraftController({
      works: store.asProfileWorks(),
      adapter: makeBookAdapter(),
      scope: createScope(fakeScheduler()),
      initialId: null,
      newId: () => 'asset-book',
    });
    controller.activate();

    store.holdSaves = true;
    controller.edit((d) => ({ ...d, pages: [{ id: 'p1', pictureAsset: 'pic-1', text: '' }] }), {
      putAssets: { 'pic-1': new Uint8Array([1]) },
    });
    const flush1 = controller.flush();
    await vi.waitFor(() => expect(store.saveCalls).toHaveLength(1));

    // Update the same asset id while save 1 is in flight.
    controller.edit((d) => ({ ...d, title: 'Updated' }), { putAssets: { 'pic-1': new Uint8Array([2]) } });

    const call1 = store.saveCalls[0];
    if (call1 === undefined) throw new Error('expected call 1');
    call1.gate.resolve({ ok: true, value: store.commitSave(call1.input) });
    await vi.waitFor(() => expect(store.saveCalls).toHaveLength(2));

    const call2 = store.saveCalls[1];
    if (call2 === undefined) throw new Error('expected call 2');
    expect(call2.input.putAssets?.['pic-1']).toEqual(new Uint8Array([2]));
    call2.gate.resolve({ ok: true, value: store.commitSave(call2.input) });

    expect(await flush1).toBe(true);
    expect(store.stored.get('asset-book')?.assets.get('pic-1')).toEqual(new Uint8Array([2]));
    expect(readStoredBook(store, 'asset-book').title).toBe('Updated');
  });

  it('randomized interleavings preserve draft isolation, durability when flush returns true, and unique ids', async () => {
    const rng = createRandom(42);
    const totalRuns = 250;

    for (let run = 0; run < totalRuns; run++) {
      const store = new FakeWorksStore();
      store.holdSaves = true;
      let idSeq = 1;
      const allocatedIds = new Set<string>();
      const newId = () => {
        const id = `w-${run}-${idSeq++}`;
        expect(allocatedIds.has(id)).toBe(false);
        allocatedIds.add(id);
        return id;
      };
      const controller = new WorkDraftController({
        works: store.asProfileWorks(),
        adapter: makeBookAdapter(),
        scope: createScope(fakeScheduler()),
        initialId: null,
        newId,
      });
      controller.activate();

      const expectedByDraft = new Map<string, string>();
      const originByWork = new Map<string, string>();
      const lostEdits: string[] = [];
      const originOf = (id: string): string => originByWork.get(id) ?? id;
      const resolvePendingSaves = (failChance: number) => {
        while (true) {
          const pending = store.saveCalls.find((call) => !call.applied);
          if (pending === undefined) break;
          pending.applied = true;
          if (rng.next() < failChance) {
            pending.gate.resolve({ ok: false, error: new BridgeError('io', 'injected') });
          } else {
            pending.gate.resolve({ ok: true, value: store.commitSave(pending.input) });
          }
        }
      };

      const steps = 16;
      for (let step = 0; step < steps; step++) {
        const choice = Math.floor(rng.next() * 7);
        const snap = controller.snapshot;
        if (choice === 0 || choice === 1) {
          // Edit active draft with its own draft-scoped tag so cross-draft contamination is obvious.
          if (snap.status === 'ready') {
            const title = `${originOf(snap.id)}:v${step}`;
            if (controller.edit((d) => ({ ...d, title }))) {
              expectedByDraft.set(snap.id, title);
            }
          }
        } else if (choice === 2) {
          // Start a save without awaiting yet.
          void controller.flush();
          await Promise.resolve();
        } else if (choice === 3) {
          // Finish or fail queued saves.
          resolvePendingSaves(0.25);
          await Promise.resolve();
          await Promise.resolve();
        } else if (choice === 4) {
          // Flush all the way; when it returns true, storage must hold the exact draft title.
          const flushPromise = controller.flush();
          for (let drain = 0; drain < 6; drain++) {
            await Promise.resolve();
            resolvePendingSaves(0);
          }
          const ok = await flushPromise;
          const after = controller.snapshot;
          const expectedTitle = after.status === 'ready' ? expectedByDraft.get(after.id) : undefined;
          if (ok && after.status === 'ready' && expectedTitle !== undefined) {
            const actualTitle = readStoredBook(store, after.id).title;
            if (actualTitle !== expectedTitle) {
              lostEdits.push(`${after.id}: expected ${expectedTitle}, got ${actualTitle}`);
            }
          }
        } else if (choice === 5) {
          // Copy or trash active draft after resolving pending writes.
          const targetId = snap.status === 'ready' ? snap.id : null;
          if (targetId !== null && store.stored.has(targetId)) {
            const doCopy = rng.next() < 0.5;
            const opId = newId();
            const opPromise = doCopy ? controller.copyWork(targetId, opId) : controller.trashWork(targetId, opId);
            for (let drain = 0; drain < 6; drain++) {
              await Promise.resolve();
              resolvePendingSaves(0);
            }
            const res = await opPromise;
            if (doCopy && res.ok) {
              originByWork.set(opId, originOf(targetId));
            }
          }
        } else {
          // Switch to a new draft or reopen an existing saved one.
          const savedIds = [...store.stored.entries()].filter(([, v]) => v.place === 'saved').map(([id]) => id);
          const pickedId = savedIds[Math.floor(rng.next() * savedIds.length)] ?? savedIds[0];
          const nextPromise =
            pickedId !== undefined && rng.next() < 0.5 ? controller.openWork(pickedId) : controller.newWork();
          for (let drain = 0; drain < 6; drain++) {
            await Promise.resolve();
            resolvePendingSaves(0);
          }
          await nextPromise;
        }
      }

      // Final invariant check: every stored work's title carries its own origin id prefix, never another draft's.
      const badTitles: string[] = [];
      for (const [id, entry] of store.stored) {
        const parsed = parseWorkData('book', entry.data);
        if (!parsed.ok) {
          badTitles.push(`${id}:invalid`);
        } else if (parsed.value.title !== '' && !parsed.value.title.startsWith(`${originOf(id)}:`)) {
          badTitles.push(`${id}:${parsed.value.title}`);
        }
      }
      expect(lostEdits).toEqual([]);
      expect(badTitles).toEqual([]);
      // No duplicate ids in storage map keys (guaranteed by Map) and every allocated id was unique.
      expect(store.stored.size).toBeLessThanOrEqual(allocatedIds.size);
    }
  });

  it('finding 1 (round 2): late timed-out save with picture does not block clearing picture and saving again', async () => {
    const store = new FakeWorksStore();
    const controller = new WorkDraftController({
      works: store.asProfileWorks(),
      adapter: makeBookAdapter(),
      scope: createScope(fakeScheduler()),
      initialId: null,
      newId: () => 'book-late-pic',
    });
    controller.activate();
    store.holdSaves = true;

    controller.edit((d) => ({ ...d, title: 'With pic', pages: [{ id: 'p1', pictureAsset: 'pic', text: '' }] }), {
      putAssets: { pic: new Uint8Array([1, 2, 3, 4]) },
    });
    const timedOutFlush = controller.flush();
    await vi.waitFor(() => expect(store.saveCalls).toHaveLength(1));

    // Caller times out, but the underlying write commits late.
    const first = store.saveCalls[0];
    if (first === undefined) throw new Error('expected first save');
    first.gate.resolve({ ok: false, error: new BridgeError('io', 'deadline exceeded') });
    expect(await timedOutFlush).toBe(false);
    store.commitSave(first.input);
    first.applied = true;

    // Clear the picture and change the title; the next save MUST succeed and drop pic.
    store.holdSaves = false;
    controller.edit((d) => ({ ...d, title: 'Cleared', pages: [{ id: 'p1', pictureAsset: null, text: '' }] }));
    expect(await controller.flush()).toBe(true);
    expect(readStoredBook(store, 'book-late-pic').title).toBe('Cleared');
    expect(store.stored.get('book-late-pic')?.assets.size).toBe(0);
  });

  it('finding 3 (round 2): emptied draft after timed-out first save is not clean until storage agrees', async () => {
    const store = new FakeWorksStore();
    const controller = new WorkDraftController({
      works: store.asProfileWorks(),
      adapter: makeBookAdapter(),
      scope: createScope(fakeScheduler()),
      initialId: null,
      newId: () => 'book-late-first',
    });
    controller.activate();
    store.holdSaves = true;

    controller.edit((d) => ({ ...d, title: 'Secret words' }));
    const firstFlush = controller.flush();
    await vi.waitFor(() => expect(store.saveCalls).toHaveLength(1));

    const first = store.saveCalls[0];
    if (first === undefined) throw new Error('expected first save');
    first.gate.resolve({ ok: false, error: new BridgeError('io', 'deadline exceeded') });
    expect(await firstFlush).toBe(false);
    // The timed-out first write lands late in storage.
    store.commitSave(first.input);
    first.applied = true;

    // Child erases the title. Quit MUST report pending changes and flush MUST reconcile storage.
    controller.edit((d) => ({ ...d, title: '' }));
    expect(controller.hasPendingChanges()).toBe(true);
    store.holdSaves = false;
    expect(await controller.flush()).toBe(true);
    expect(readStoredBook(store, 'book-late-first').title).toBe('');
  });

  it('finding 4 (round 2): pending deletion exposes deleting state and lets the child start new or leave', async () => {
    const store = new FakeWorksStore();
    store.seedBook('book-del', {
      version: 1,
      kind: 'book',
      title: 'To trash',
      author: '',
      pages: [{ id: 'p1', pictureAsset: null, text: '' }],
    });
    let seq = 1;
    const controller = new WorkDraftController({
      works: store.asProfileWorks(),
      adapter: makeBookAdapter(),
      scope: createScope(fakeScheduler()),
      initialId: 'book-del',
      newId: () => `new-${seq++}`,
    });
    controller.activate();
    await vi.waitFor(() => expect(controller.snapshot.status).toBe('ready'));

    store.holdTrash = true;
    const trashPromise = controller.trashWork('book-del', 'del-1');
    await vi.waitFor(() => expect(store.trashGates).toHaveLength(1));

    expect(controller.snapshot).toMatchObject({ status: 'ready', id: 'book-del', deleting: true });
    // Flush returns true because the draft is already saved; Back and New MUST work!
    expect(await controller.flush()).toBe(true);
    expect(await controller.newWork()).toBe(true);
    expect(controller.snapshot).toMatchObject({ status: 'ready', id: 'new-1' });
    expect(controller.edit((d) => ({ ...d, title: 'Fresh work' }))).toBe(true);

    // Resolving the pending deletion finishes on book-del without touching new-1.
    const gate = store.trashGates[0];
    if (gate === undefined) throw new Error('expected trash gate');
    const orig = store.stored.get('book-del');
    if (orig !== undefined) orig.place = 'trash';
    gate.gate.resolve({ ok: true, value: undefined });
    expect(await trashPromise).toEqual({ ok: true, detached: false });
    expect(controller.snapshot).toMatchObject({ status: 'ready', id: 'new-1' });
    if (controller.snapshot.status !== 'ready') throw new Error('expected ready');
    expect(controller.snapshot.data.title).toBe('Fresh work');
  });

  it('finding 8 (round 2): drops unreferenced asset bytes before save and keeps snapshot assets map stable across text edits', async () => {
    const store = new FakeWorksStore();
    const controller = new WorkDraftController({
      works: store.asProfileWorks(),
      adapter: makeBookAdapter(),
      scope: createScope(fakeScheduler()),
      initialId: null,
      newId: () => 'book-mem',
    });
    controller.activate();

    // Add and clear 40 distinct pictures before saving.
    for (let i = 0; i < 40; i += 1) {
      const assetId = `pic-${i}`;
      controller.edit((d) => ({ ...d, pages: [{ id: 'p1', pictureAsset: assetId, text: '' }] }), {
        putAssets: { [assetId]: new Uint8Array(64).fill(i) },
      });
      controller.edit((d) => ({ ...d, pages: [{ id: 'p1', pictureAsset: null, text: '' }] }));
    }
    if (controller.snapshot.status !== 'ready') throw new Error('expected ready');
    expect(controller.snapshot.assets.size).toBe(0);

    // Keep one picture and edit the title 10 times; snapshot.assets must keep its identity.
    controller.edit((d) => ({ ...d, pages: [{ id: 'p1', pictureAsset: 'keep', text: '' }] }), {
      putAssets: { keep: new Uint8Array([1, 2, 3]) },
    });
    const assetsRef = controller.snapshot.assets;
    for (let i = 0; i < 10; i += 1) {
      controller.edit((d) => ({ ...d, title: `Title ${i}` }));
      expect(controller.snapshot.status === 'ready' && controller.snapshot.assets).toBe(assetsRef);
    }
  });
});

import type { ProfileWorks } from '../../../app/session/sessionStore.ts';
import type { Scope } from '../../../core/activityKit/scope.ts';
import type { BridgeError, WorkSummary } from '../../../core/platform/bridge.ts';
import type { WorkKind } from '../../../core/platform/names.ts';
import { newPictureId } from '../../../core/storage/ids.ts';
import { parseWorkData, referencedWorkAssets, type WorkDataByKind } from '../../../core/storage/works.ts';

const DEFAULT_WORK_AUTOSAVE_MS = 1500;

export type WorkDraftState<T> =
  | {
      readonly status: 'loading';
      readonly requestedId: string;
      readonly token: number;
    }
  | {
      readonly status: 'failed';
      readonly requestedId: string;
      readonly token: number;
    }
  | {
      readonly status: 'ready';
      readonly token: number;
      /** Allocated once before the first save attempt, or equal to the loaded work's id. */
      readonly id: string;
      /** True once loaded from storage or after at least one save succeeded. */
      readonly persisted: boolean;
      readonly data: T;
      readonly assets: ReadonlyMap<string, Uint8Array>;
      readonly dirty: boolean;
      readonly saveFailed: boolean;
      /** True while a deletion request for this open draft is still waiting on storage. */
      readonly deleting: boolean;
    };

interface WorkLoadResult<T> {
  readonly data: T;
  readonly assets: ReadonlyMap<string, Uint8Array>;
}

interface WorkSaveContext<T> {
  readonly data: T;
  readonly assets: ReadonlyMap<string, Uint8Array>;
  readonly putAssetIds: readonly string[];
}

interface WorkSavePayload {
  readonly data: string;
  readonly thumbnail: Uint8Array;
  readonly putAssets: Record<string, Uint8Array>;
}

export interface WorkDraftAdapter<K extends WorkKind, T> {
  readonly kind: K;
  readonly createEmpty: () => T;
  readonly hasContent: (data: T) => boolean;
  readonly liveAssets: (data: T) => readonly string[];
  /**
   * Builds editor state from a validated manifest and every referenced asset.
   * Rejecting or throwing fails the load without binding the work's id.
   */
  readonly fromLoaded: (
    parsed: WorkDataByKind[K],
    assets: ReadonlyMap<string, Uint8Array>,
  ) => Promise<WorkLoadResult<T>> | WorkLoadResult<T>;
  /** Optional synchronous hook run before capturing revisions (for example committing open strokes). */
  readonly beforeSnapshot?: (data: T) => void;
  readonly prepareSave: (context: WorkSaveContext<T>) => Promise<WorkSavePayload>;
}

export interface DraftEditOptions {
  /** New or replaced asset bytes keyed by asset id. */
  readonly putAssets?: Readonly<Record<string, Uint8Array>> | undefined;
  /** Asset ids whose bytes changed outside `putAssets` (for example a painted movie frame). */
  readonly dirtyAssetIds?: readonly string[] | undefined;
  /** Reject the edit when the active draft token no longer matches. */
  readonly expectedToken?: number | undefined;
  /** Whether to schedule autosave after applying the edit (default: true). */
  readonly schedule?: boolean | undefined;
}

export type WorkCopyResult =
  | { readonly ok: true; readonly value: WorkSummary }
  | { readonly ok: false; readonly reason: 'save-failed' | 'not-found' }
  | { readonly ok: false; readonly reason: 'copy-failed'; readonly error: BridgeError };

export type WorkTrashResult =
  | { readonly ok: true; readonly detached: boolean }
  | { readonly ok: false; readonly reason: 'save-failed' }
  | { readonly ok: false; readonly reason: 'trash-failed'; readonly error: BridgeError };

export type WorkRestoreResult =
  | { readonly ok: true; readonly value: WorkSummary; readonly reopened: boolean }
  | { readonly ok: false; readonly error: BridgeError };

export interface WorkDraftControllerOptions<K extends WorkKind, T> {
  readonly works: ProfileWorks;
  readonly adapter: WorkDraftAdapter<K, T>;
  readonly scope: Scope;
  readonly initialId: string | null;
  readonly autosaveDelayMs?: number | undefined;
  readonly newId?: (() => string) | undefined;
  readonly onSaveFailed?: (() => void) | undefined;
  readonly onLoadFailed?: (() => void) | undefined;
}

interface LoadingInternal {
  readonly status: 'loading';
  readonly requestedId: string;
  readonly token: number;
}

interface FailedInternal {
  readonly status: 'failed';
  readonly requestedId: string;
  readonly token: number;
}

interface ReadyInternal<T> {
  readonly status: 'ready';
  readonly token: number;
  readonly id: string;
  persisted: boolean;
  /** True once a save call has been issued for this draft (even if it timed out or failed). */
  saveAttempted: boolean;
  data: T;
  readonly assets: Map<string, Uint8Array>;
  assetsVersion: number;
  cachedAssetsVersion: number;
  cachedAssets: ReadonlyMap<string, Uint8Array>;
  readonly inFlightAssetCounts: Map<string, number>;
  metaRevision: number;
  savedMetaRevision: number;
  readonly assetRevisions: Map<string, number>;
  readonly savedAssetRevisions: Map<string, number>;
  readonly savedAssetIds: Set<string>;
  saveFailed: boolean;
  inFlight: Promise<boolean> | null;
  /** Blocks edits and autosaves while the active work is being trashed. */
  locked: boolean;
}

type InternalState<T> = LoadingInternal | FailedInternal | ReadyInternal<T>;

/**
 * Single lifecycle engine for multi-file saved works (books, moving pictures, sticker scenes).
 *
 * Guarantees:
 * - Each draft allocates one id before its first save attempt and reuses it across retries.
 * - An existing work id is bound only after its manifest and every referenced asset load.
 * - Every edit increments draft and asset revisions; a save clears only the revisions it wrote.
 * - A save sends every live asset it has no acknowledgement for; the store computes the final set.
 * - Once any save has been attempted, an emptied draft stays pending until storage agrees.
 * - A pending deletion exposes `deleting: true`, blocks edits, and still allows leaving or New.
 * - Unreferenced asset bytes are dropped once no in-flight save snapshot needs them.
 */
export class WorkDraftController<K extends WorkKind, T> {
  private readonly works: ProfileWorks;
  private readonly adapter: WorkDraftAdapter<K, T>;
  private readonly scope: Scope;
  private readonly autosaveDelayMs: number;
  private readonly newId: () => string;
  private readonly onSaveFailed?: (() => void) | undefined;
  private readonly onLoadFailed?: (() => void) | undefined;

  private nextToken = 1;
  private loadSequence = 0;
  private intentSequence = 0;
  private active = false;
  private needsInitialLoad: boolean;
  private detachedTrashedId: string | null = null;
  private cancelAutosave: () => void = () => undefined;
  private internal: InternalState<T>;
  private cachedSnapshot: WorkDraftState<T>;
  private readonly listeners = new Set<() => void>();

  constructor(options: WorkDraftControllerOptions<K, T>) {
    this.works = options.works;
    this.adapter = options.adapter;
    this.scope = options.scope;
    this.autosaveDelayMs = options.autosaveDelayMs ?? DEFAULT_WORK_AUTOSAVE_MS;
    this.newId = options.newId ?? newPictureId;
    this.onSaveFailed = options.onSaveFailed;
    this.onLoadFailed = options.onLoadFailed;

    if (options.initialId !== null) {
      this.internal = {
        status: 'loading',
        requestedId: options.initialId,
        token: this.allocateToken(),
      };
      this.needsInitialLoad = true;
    } else {
      this.internal = this.createFreshInternal(this.adapter.createEmpty(), false, undefined);
      this.needsInitialLoad = false;
    }
    this.cachedSnapshot = this.buildSnapshot();
  }

  get snapshot(): WorkDraftState<T> {
    return this.cachedSnapshot;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  activate(): void {
    this.active = true;
    if (this.needsInitialLoad && this.internal.status === 'loading') {
      this.needsInitialLoad = false;
      void this.loadIntoDraft(this.internal.requestedId);
    }
  }

  deactivate(): void {
    this.active = false;
    this.cancelTimer();
    if (this.internal.status === 'loading') {
      // Cancel in-flight initial load so React StrictMode's remount runs cleanly.
      this.loadSequence += 1;
      this.needsInitialLoad = true;
    }
  }

  hasPendingChanges(): boolean {
    if (this.internal.status !== 'ready') return false;
    return this.draftHasPendingChanges(this.internal);
  }

  /** Applies an edit only while the draft is ready and unlocked. Returns whether it applied. */
  edit(updater: (current: T) => T, options: DraftEditOptions = {}): boolean {
    const draft = this.internal;
    if (draft.status !== 'ready' || draft.locked) return false;
    if (options.expectedToken !== undefined && draft.token !== options.expectedToken) return false;

    const nextData = updater(draft.data);
    draft.data = nextData;
    draft.metaRevision += 1;

    if (options.putAssets !== undefined) {
      for (const [assetId, bytes] of Object.entries(options.putAssets)) {
        draft.assets.set(assetId, bytes);
        draft.assetsVersion += 1;
        draft.assetRevisions.set(assetId, (draft.assetRevisions.get(assetId) ?? 0) + 1);
      }
    }
    if (options.dirtyAssetIds !== undefined) {
      for (const assetId of options.dirtyAssetIds) {
        draft.assetRevisions.set(assetId, (draft.assetRevisions.get(assetId) ?? 0) + 1);
      }
    }

    this.pruneUnreferencedAssets(draft);

    if (!draft.persisted && !draft.saveAttempted && !this.adapter.hasContent(draft.data)) {
      draft.saveFailed = false;
      this.cancelTimer();
    } else if (options.schedule !== false) {
      this.scheduleAutosave();
    }

    this.emit();
    return true;
  }

  /**
   * Loops until storage holds every edit on screen for the active draft.
   * Returns true only when nothing newer is waiting to be saved.
   * Returns true when no draft is loaded (loading or failed), or when the draft is already flushed
   * and locked for deletion, so the child is never trapped.
   */
  async flush(): Promise<boolean> {
    this.cancelTimer();
    const draft = this.internal;
    if (draft.status !== 'ready') return true;
    if (draft.locked) return !this.draftHasPendingChanges(draft);

    for (;;) {
      if (this.internal !== draft) return false;
      if (draft.locked) return !this.draftHasPendingChanges(draft);
      if (draft.inFlight !== null) {
        await draft.inFlight;
        if (this.internal !== draft) return false;
        if (!this.draftHasPendingChanges(draft)) {
          return !draft.saveFailed;
        }
        continue;
      }

      this.adapter.beforeSnapshot?.(draft.data);
      if (this.internal !== draft) return false;
      if (!this.draftHasPendingChanges(draft)) {
        if (draft.saveFailed) {
          draft.saveFailed = false;
          this.emit();
        }
        return true;
      }

      const ok = await this.saveOnce(draft);
      if (this.internal !== draft) return ok && !this.draftHasPendingChanges(draft);
      if (!ok) return false;
      if (!this.draftHasPendingChanges(draft)) return true;
    }
  }

  /**
   * Flushes the active draft before running `action`. If the flush fails, `action` does not run
   * and the child stays on their current work.
   */
  async leaveDraft(action: () => void | Promise<void>): Promise<boolean> {
    const myIntent = ++this.intentSequence;
    const flushed = await this.flush();
    if (!flushed || myIntent !== this.intentSequence) return false;
    await action();
    return true;
  }

  /** Flushes the current draft, then loads `id` into a fresh draft token. */
  async openWork(id: string): Promise<boolean> {
    const myIntent = ++this.intentSequence;
    const flushed = await this.flush();
    if (!flushed || myIntent !== this.intentSequence) return false;
    this.detachedTrashedId = null;
    return this.loadIntoDraft(id);
  }

  /** Retries the work whose load most recently failed. */
  async retryLoad(): Promise<boolean> {
    if (this.internal.status !== 'failed') return false;
    this.intentSequence += 1;
    return this.loadIntoDraft(this.internal.requestedId);
  }

  /** Flushes the current draft, then moves to a brand-new blank draft with a fresh id. */
  async newWork(): Promise<boolean> {
    const myIntent = ++this.intentSequence;
    const flushed = await this.flush();
    if (!flushed || myIntent !== this.intentSequence) return false;
    this.detachedTrashedId = null;
    this.enterNewDraft(this.adapter.createEmpty(), false, undefined);
    return true;
  }

  /**
   * Replaces the current draft with a pre-built new draft (such as frames imported from the
   * gallery). Callers must flush via `flush` / `leaveDraft` immediately beforehand.
   */
  startDraftWith(
    data: T,
    options: {
      putAssets?: Readonly<Record<string, Uint8Array>>;
      dirtyAssetIds?: readonly string[];
      schedule?: boolean;
      expectedToken?: number;
      requireClean?: boolean;
    } = {},
  ): boolean {
    if (options.expectedToken !== undefined && this.internal.token !== options.expectedToken) return false;
    if (
      options.requireClean === true &&
      this.internal.status === 'ready' &&
      (this.internal.locked || this.draftHasPendingChanges(this.internal))
    ) {
      return false;
    }
    this.intentSequence += 1;
    this.detachedTrashedId = null;
    this.enterNewDraft(data, true, options.putAssets, options.dirtyAssetIds);
    if (options.schedule !== false) this.scheduleAutosave();
    return true;
  }

  /** Copies a work. When copying the open draft, flushes first so the copy includes latest edits. */
  async copyWork(id: string, destinationId?: string): Promise<WorkCopyResult> {
    const current = this.internal;
    if (current.status === 'ready' && current.id === id) {
      const flushed = await this.flush();
      if (!flushed) return { ok: false, reason: 'save-failed' };
      const after = this.internal;
      if (after.status === 'ready' && after.id === id && !after.persisted) {
        return { ok: false, reason: 'not-found' };
      }
    }
    const res = await this.works.copy(this.adapter.kind, id, destinationId ?? this.newId());
    if (!res.ok) return { ok: false, reason: 'copy-failed', error: res.error };
    return { ok: true, value: res.value };
  }

  /**
   * Trashes a work. When trashing the open draft, flushes first, locks the draft with
   * `deleting: true` while trash runs (still allowing the child to leave or start a new one),
   * and detaches to a fresh blank draft on success if the child is still on that draft.
   */
  async trashWork(id: string, deletionId?: string): Promise<WorkTrashResult> {
    const current = this.internal;
    const isActive = current.status === 'ready' && current.id === id;
    if (isActive) {
      const flushed = await this.flush();
      if (!flushed) return { ok: false, reason: 'save-failed' };
    }

    const activeDraft = this.internal;
    const lockedDraft = activeDraft.status === 'ready' && activeDraft.id === id ? activeDraft : null;
    if (lockedDraft !== null) {
      this.cancelTimer();
      lockedDraft.locked = true;
      this.emit();
    }

    const res = await this.works.trash(this.adapter.kind, id, deletionId ?? this.newId());
    if (!res.ok) {
      if (lockedDraft !== null && this.internal === lockedDraft) {
        lockedDraft.locked = false;
        this.emit();
      }
      return { ok: false, reason: 'trash-failed', error: res.error };
    }

    let detached = false;
    if (lockedDraft !== null && this.internal === lockedDraft) {
      this.detachedTrashedId = id;
      this.intentSequence += 1;
      this.enterNewDraft(this.adapter.createEmpty(), false, undefined);
      detached = true;
    }
    return { ok: true, detached };
  }

  /** Restores a trashed work. If it was the open draft that was just trashed, opens it again. */
  async restoreWork(id: string): Promise<WorkRestoreResult> {
    const tokenBefore = this.internal.token;
    const intentBefore = this.intentSequence;
    const res = await this.works.restore(this.adapter.kind, id);
    if (!res.ok) return { ok: false, error: res.error };
    let reopened = false;
    if (this.detachedTrashedId === id && this.internal.token === tokenBefore && this.intentSequence === intentBefore) {
      this.detachedTrashedId = null;
      reopened = await this.openWork(id);
    }
    return { ok: true, value: res.value, reopened };
  }

  private allocateToken(): number {
    const token = this.nextToken;
    this.nextToken += 1;
    return token;
  }

  private cancelTimer(): void {
    this.cancelAutosave();
    this.cancelAutosave = () => undefined;
  }

  private scheduleAutosave(): void {
    this.cancelTimer();
    if (!this.active || this.scope.disposed) return;
    if (this.internal.status !== 'ready' || this.internal.locked) return;
    const expectedToken = this.internal.token;
    this.cancelAutosave = this.scope.setTimeout(() => {
      if (this.internal.status === 'ready' && this.internal.token === expectedToken) {
        void this.flush();
      }
    }, this.autosaveDelayMs);
  }

  private draftHasPendingChanges(draft: ReadyInternal<T>): boolean {
    if (!draft.persisted && !draft.saveAttempted && !this.adapter.hasContent(draft.data)) return false;
    if (draft.metaRevision > draft.savedMetaRevision) return true;
    const liveIds = new Set(this.adapter.liveAssets(draft.data));
    for (const assetId of liveIds) {
      if (!draft.savedAssetIds.has(assetId)) return true;
      const rev = draft.assetRevisions.get(assetId) ?? 0;
      const savedRev = draft.savedAssetRevisions.get(assetId) ?? 0;
      if (rev > savedRev) return true;
    }
    for (const assetId of draft.savedAssetIds) {
      if (!liveIds.has(assetId)) return true;
    }
    return false;
  }

  private pruneUnreferencedAssets(draft: ReadyInternal<T>): boolean {
    const liveIds = new Set(this.adapter.liveAssets(draft.data));
    let removed = false;
    for (const assetId of draft.assets.keys()) {
      if (liveIds.has(assetId)) continue;
      if ((draft.inFlightAssetCounts.get(assetId) ?? 0) > 0) continue;
      draft.assets.delete(assetId);
      draft.assetsVersion += 1;
      removed = true;
      if (!draft.savedAssetIds.has(assetId)) {
        draft.assetRevisions.delete(assetId);
        draft.savedAssetRevisions.delete(assetId);
      }
    }
    return removed;
  }

  private saveOnce(draft: ReadyInternal<T>): Promise<boolean> {
    const snapMetaRev = draft.metaRevision;
    const snapData = draft.data;
    const snapLiveIds = new Set(this.adapter.liveAssets(snapData));
    const putAssetIds: string[] = [];
    const snapAssetRevs = new Map<string, number>();

    for (const assetId of snapLiveIds) {
      const rev = draft.assetRevisions.get(assetId) ?? 0;
      const savedRev = draft.savedAssetRevisions.get(assetId) ?? 0;
      if (!draft.savedAssetIds.has(assetId) || rev > savedRev) {
        putAssetIds.push(assetId);
        snapAssetRevs.set(assetId, rev);
      }
    }

    // Snapshot only the live assets referenced by this save, and hold their refs until settled.
    const assetsCopy = new Map<string, Uint8Array>();
    for (const assetId of snapLiveIds) {
      const bytes = draft.assets.get(assetId);
      if (bytes !== undefined) assetsCopy.set(assetId, bytes);
      draft.inFlightAssetCounts.set(assetId, (draft.inFlightAssetCounts.get(assetId) ?? 0) + 1);
    }

    const releaseAssetRefs = (): boolean => {
      for (const assetId of snapLiveIds) {
        const nextCount = (draft.inFlightAssetCounts.get(assetId) ?? 1) - 1;
        if (nextCount <= 0) draft.inFlightAssetCounts.delete(assetId);
        else draft.inFlightAssetCounts.set(assetId, nextCount);
      }
      return this.pruneUnreferencedAssets(draft);
    };

    const run = (async (): Promise<boolean> => {
      try {
        const prepared = await this.adapter.prepareSave({
          data: snapData,
          assets: assetsCopy,
          putAssetIds,
        });
        if (this.internal !== draft || draft.locked) return false;

        // Mark before the bridge call so an emptied draft after a timed-out first save reconciles.
        draft.saveAttempted = true;
        const saved = await this.works.save(this.adapter.kind, {
          id: draft.id,
          data: prepared.data,
          thumbnail: prepared.thumbnail,
          putAssets: prepared.putAssets,
        });

        // A save belongs to the draft that started it. Ignore completions from previous drafts.
        if (this.internal !== draft) return false;

        if (!saved.ok) {
          draft.saveFailed = true;
          this.onSaveFailed?.();
          this.emit();
          return false;
        }

        draft.persisted = true;
        draft.savedMetaRevision = Math.max(draft.savedMetaRevision, snapMetaRev);
        for (const assetId of Object.keys(prepared.putAssets)) {
          draft.savedAssetIds.add(assetId);
          const snapRev = snapAssetRevs.get(assetId);
          if (snapRev !== undefined) {
            const prevSaved = draft.savedAssetRevisions.get(assetId) ?? 0;
            draft.savedAssetRevisions.set(assetId, Math.max(prevSaved, snapRev));
          }
        }
        for (const assetId of draft.savedAssetIds) {
          if (!snapLiveIds.has(assetId)) {
            draft.savedAssetIds.delete(assetId);
            draft.savedAssetRevisions.delete(assetId);
          }
        }

        draft.saveFailed = false;
        this.emit();
        return true;
      } catch {
        if (this.internal !== draft) return false;
        draft.saveFailed = true;
        this.onSaveFailed?.();
        this.emit();
        return false;
      }
    })();

    draft.inFlight = run;
    return run.finally(() => {
      if (draft.inFlight === run) draft.inFlight = null;
      const pruned = releaseAssetRefs();
      if (pruned && this.internal === draft) this.emit();
    });
  }

  private async loadIntoDraft(requestedId: string): Promise<boolean> {
    this.cancelTimer();
    const myLoad = ++this.loadSequence;
    this.internal = {
      status: 'loading',
      requestedId,
      token: this.allocateToken(),
    };
    this.emit();

    try {
      const dataRes = await this.works.readData(this.adapter.kind, requestedId);
      if (myLoad !== this.loadSequence) return false;
      if (!dataRes.ok) throw dataRes.error;

      const parsed = parseWorkData(this.adapter.kind, dataRes.value);
      if (!parsed.ok) throw new Error(`Invalid ${this.adapter.kind} data`);

      const requiredAssets = [...new Set(referencedWorkAssets(this.adapter.kind, parsed.value))];
      const loadedAssets = new Map<string, Uint8Array>();
      for (const assetId of requiredAssets) {
        const assetRes = await this.works.readAsset(this.adapter.kind, requestedId, assetId);
        if (myLoad !== this.loadSequence) return false;
        if (!assetRes.ok) throw assetRes.error;
        loadedAssets.set(assetId, assetRes.value);
      }

      const loaded = await this.adapter.fromLoaded(parsed.value, loadedAssets);
      if (myLoad !== this.loadSequence) return false;

      const assetRevisions = new Map<string, number>();
      const savedAssetRevisions = new Map<string, number>();
      for (const assetId of requiredAssets) {
        assetRevisions.set(assetId, 1);
        savedAssetRevisions.set(assetId, 1);
      }

      const copiedAssets = new Map(loaded.assets);
      this.internal = {
        status: 'ready',
        token: this.allocateToken(),
        id: requestedId,
        persisted: true,
        saveAttempted: true,
        data: loaded.data,
        assets: copiedAssets,
        assetsVersion: 1,
        cachedAssetsVersion: 1,
        cachedAssets: new Map(copiedAssets),
        inFlightAssetCounts: new Map(),
        metaRevision: 0,
        savedMetaRevision: 0,
        assetRevisions,
        savedAssetRevisions,
        savedAssetIds: new Set(requiredAssets),
        saveFailed: false,
        inFlight: null,
        locked: false,
      };
      this.emit();
      return true;
    } catch {
      if (myLoad !== this.loadSequence) return false;
      this.internal = {
        status: 'failed',
        requestedId,
        token: this.allocateToken(),
      };
      this.onLoadFailed?.();
      this.emit();
      return false;
    }
  }

  private enterNewDraft(
    data: T,
    markDirty: boolean,
    putAssets?: Readonly<Record<string, Uint8Array>>,
    dirtyAssetIds?: readonly string[],
  ): void {
    this.cancelTimer();
    this.loadSequence += 1;
    this.internal = this.createFreshInternal(data, markDirty, putAssets, dirtyAssetIds);
    this.emit();
  }

  private createFreshInternal(
    data: T,
    markDirty: boolean,
    putAssets?: Readonly<Record<string, Uint8Array>>,
    dirtyAssetIds?: readonly string[],
  ): ReadyInternal<T> {
    const assets = new Map<string, Uint8Array>();
    const assetRevisions = new Map<string, number>();
    if (putAssets !== undefined) {
      for (const [assetId, bytes] of Object.entries(putAssets)) {
        assets.set(assetId, bytes);
        assetRevisions.set(assetId, 1);
      }
    }
    if (dirtyAssetIds !== undefined) {
      for (const assetId of dirtyAssetIds) {
        assetRevisions.set(assetId, (assetRevisions.get(assetId) ?? 0) + 1);
      }
    }
    return {
      status: 'ready',
      token: this.allocateToken(),
      id: this.newId(),
      persisted: false,
      saveAttempted: false,
      data,
      assets,
      assetsVersion: 1,
      cachedAssetsVersion: 1,
      cachedAssets: new Map(assets),
      inFlightAssetCounts: new Map(),
      metaRevision: markDirty ? 1 : 0,
      savedMetaRevision: 0,
      assetRevisions,
      savedAssetRevisions: new Map(),
      savedAssetIds: new Set(),
      saveFailed: false,
      inFlight: null,
      locked: false,
    };
  }

  private buildSnapshot(): WorkDraftState<T> {
    const current = this.internal;
    switch (current.status) {
      case 'loading':
        return { status: 'loading', requestedId: current.requestedId, token: current.token };
      case 'failed':
        return { status: 'failed', requestedId: current.requestedId, token: current.token };
      case 'ready':
        if (current.cachedAssetsVersion !== current.assetsVersion) {
          current.cachedAssets = new Map(current.assets);
          current.cachedAssetsVersion = current.assetsVersion;
        }
        return {
          status: 'ready',
          token: current.token,
          id: current.id,
          persisted: current.persisted,
          data: current.data,
          assets: current.cachedAssets,
          dirty: this.draftHasPendingChanges(current),
          saveFailed: current.saveFailed,
          deleting: current.locked,
        };
    }
  }

  private emit(): void {
    this.cachedSnapshot = this.buildSnapshot();
    for (const listener of this.listeners) listener();
  }
}

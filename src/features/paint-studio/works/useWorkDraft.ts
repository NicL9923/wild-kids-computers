import { useBlocker } from '@tanstack/react-router';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { quitWork } from '../../../app/kiosk/quitWork.ts';
import type { ProfileWorks } from '../../../app/session/sessionStore.ts';
import type { Scope } from '../../../core/activityKit/scope.ts';
import type { WorkKind } from '../../../core/platform/names.ts';
import { WorkDraftController, type WorkDraftAdapter, type WorkDraftState } from './workDraftController.ts';

export interface UseWorkDraftOptions<K extends WorkKind, T> {
  readonly works: ProfileWorks;
  readonly adapter: WorkDraftAdapter<K, T>;
  readonly scope: Scope;
  readonly initialId: string | null;
  readonly autosaveDelayMs?: number;
  readonly onSaveFailed?: () => void;
  readonly onLoadFailed?: () => void;
}

/**
 * Thin React binding over `WorkDraftController`. Wires mount lifecycle, route blocking, and
 * app-quit flushing so every saved-work editor shares one state machine.
 */
export function useWorkDraft<K extends WorkKind, T>(
  options: UseWorkDraftOptions<K, T>,
): { readonly controller: WorkDraftController<K, T>; readonly draft: WorkDraftState<T> } {
  const [controller] = useState(
    () =>
      new WorkDraftController({
        works: options.works,
        adapter: options.adapter,
        scope: options.scope,
        initialId: options.initialId,
        autosaveDelayMs: options.autosaveDelayMs,
        onSaveFailed: options.onSaveFailed,
        onLoadFailed: options.onLoadFailed,
      }),
  );

  const draft = useSyncExternalStore(controller.subscribe, () => controller.snapshot);

  useEffect(() => {
    controller.activate();
    return () => {
      controller.deactivate();
    };
  }, [controller]);

  useBlocker({
    shouldBlockFn: async ({ current, next }) => {
      if (current.pathname === next.pathname) return false;
      return !(await controller.flush());
    },
    enableBeforeUnload: false,
  });

  useEffect(
    () =>
      quitWork.hold({
        pending: () => controller.hasPendingChanges(),
        finish: () => controller.flush(),
      }),
    [controller],
  );

  return { controller, draft };
}

const EMPTY_URLS: ReadonlyMap<string, string> = new Map();

/**
 * Manages object URLs for a draft's loaded PNG assets. Reuses one URL per unchanged byte buffer
 * and revokes removed, replaced, or unmounted URLs (StrictMode-safe).
 */
export function useAssetUrls(assets: ReadonlyMap<string, Uint8Array> | null): ReadonlyMap<string, string> {
  const cacheRef = useRef(new Map<string, { bytes: Uint8Array; url: string }>());
  const [urls, setUrls] = useState<ReadonlyMap<string, string>>(EMPTY_URLS);

  useEffect(() => {
    const cache = cacheRef.current;
    if (assets === null || assets.size === 0) {
      if (cache.size > 0) {
        for (const entry of cache.values()) URL.revokeObjectURL(entry.url);
        cache.clear();
        setUrls(EMPTY_URLS);
      }
      return;
    }

    let changed = cache.size !== assets.size;
    for (const [id, entry] of cache.entries()) {
      const nextBytes = assets.get(id);
      if (nextBytes === undefined || nextBytes !== entry.bytes) {
        URL.revokeObjectURL(entry.url);
        cache.delete(id);
        changed = true;
      }
    }

    for (const [id, bytes] of assets) {
      if (!cache.has(id)) {
        const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'image/png' }));
        cache.set(id, { bytes, url });
        changed = true;
      }
    }

    if (changed) {
      const next = new Map<string, string>();
      for (const [id, entry] of cache) next.set(id, entry.url);
      setUrls(next);
    }
  }, [assets]);

  useEffect(() => {
    const cache = cacheRef.current;
    return () => {
      for (const entry of cache.values()) URL.revokeObjectURL(entry.url);
      cache.clear();
    };
  }, []);

  return urls;
}

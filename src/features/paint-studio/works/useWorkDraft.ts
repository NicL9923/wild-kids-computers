import { useBlocker } from '@tanstack/react-router';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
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

/** Manages object URLs for a draft's loaded PNG assets and revokes them when replaced or unmounted. */
export function useAssetUrls(assets: ReadonlyMap<string, Uint8Array> | null): ReadonlyMap<string, string> {
  const urls = useMemo(() => {
    const next = new Map<string, string>();
    if (assets === null) return next;
    for (const [id, bytes] of assets) {
      next.set(id, URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'image/png' })));
    }
    return next;
  }, [assets]);

  useEffect(() => {
    return () => {
      for (const url of urls.values()) URL.revokeObjectURL(url);
    };
  }, [urls]);

  return urls;
}

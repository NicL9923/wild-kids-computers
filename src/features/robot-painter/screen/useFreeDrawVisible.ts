import { use, useSyncExternalStore } from 'react';
import { SessionContext } from '../../../app/session/sessionContext.ts';
import { isActivityVisible } from '../../../core/activityKit/visibility.ts';
import type { Band } from '../../../core/bands.ts';
import { resolvedVisibilityFor } from '../../../registry/activityVisibility.ts';
import freeDrawActivity from '../activities/robot-free-draw/activity.ts';

const NO_SUBSCRIBE = () => () => undefined;

/**
 * Returns whether `robot-free-draw` is currently visible for `band` under parent settings.
 * Defaults to `true` in isolated tests rendered without a `SessionProvider`.
 */
export function useFreeDrawVisible(band: Band): boolean {
  const store = use(SessionContext);
  return useSyncExternalStore(store === null ? NO_SUBSCRIBE : store.subscribe, () =>
    store === null
      ? true
      : isActivityVisible(freeDrawActivity, resolvedVisibilityFor(band, store.getSnapshot().settings)),
  );
}

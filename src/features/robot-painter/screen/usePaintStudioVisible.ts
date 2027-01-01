import { use, useSyncExternalStore } from 'react';
import { SessionContext } from '../../../app/session/sessionContext.ts';
import type { Band } from '../../../core/bands.ts';
import { isPaintStudioOpen } from '../../../registry/activityVisibility.ts';

const NO_SUBSCRIBE = () => () => undefined;

/**
 * Whether the paint studio is open to this child, so "Paint it" never leads to a closed place.
 * Defaults to `true` in isolated tests rendered without a `SessionProvider`.
 */
export function usePaintStudioVisible(band: Band): boolean {
  const store = use(SessionContext);
  return useSyncExternalStore(store === null ? NO_SUBSCRIBE : store.subscribe, () =>
    store === null ? true : isPaintStudioOpen(band, store.getSnapshot().settings),
  );
}

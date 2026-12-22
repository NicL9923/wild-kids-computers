import { useSyncExternalStore } from 'react';

/** A screen on which the paper is small enough that looking closer helps: a tablet or a phone. */
const SMALL_SCREEN = '(max-width: 1199px), (max-height: 699px)';

const query = (): MediaQueryList | undefined =>
  typeof window.matchMedia === 'function' ? window.matchMedia(SMALL_SCREEN) : undefined;

function subscribe(changed: () => void): () => void {
  const list = query();
  list?.addEventListener('change', changed);
  return () => list?.removeEventListener('change', changed);
}

export function useSmallScreen(): boolean {
  return useSyncExternalStore(subscribe, () => query()?.matches ?? false);
}

import { useSyncExternalStore } from 'react';

/** Landscape phone heights such as 667x375 and 844x390 where stacked top and bottom bars shrink the canvas. */
const COMPACT_PHONE = '(max-height: 450px)';

const query = (): MediaQueryList | undefined =>
  typeof window.matchMedia === 'function' ? window.matchMedia(COMPACT_PHONE) : undefined;

function subscribe(changed: () => void): () => void {
  const list = query();
  list?.addEventListener('change', changed);
  return () => list?.removeEventListener('change', changed);
}

export function useCompactPhone(): boolean {
  return useSyncExternalStore(subscribe, () => query()?.matches ?? false);
}

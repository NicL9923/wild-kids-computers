import { useEffect } from 'react';
import { IDLE_CHECK_MS } from '../../activityShell/timing.ts';
import { useScope } from '../../activityShell/useScope.ts';

// Wait for a calm moment during free play. A stroke or held block can cross the time limit.
export function useCheckpoint(check: (() => boolean) | undefined, busy: boolean) {
  const scope = useScope();
  useEffect(() => {
    if (!check || busy) return undefined;
    let cancel = () => {};
    const pointers = new Set<number>();
    const reset = () => {
      cancel();
      cancel = scope.setTimeout(() => {
        if (pointers.size === 0 && check()) return;
        reset();
      }, IDLE_CHECK_MS);
    };
    const release = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      reset();
    };
    const stops = [
      scope.listen(
        window,
        'pointerdown',
        (e: PointerEvent) => {
          pointers.add(e.pointerId);
          reset();
        },
        { capture: true },
      ),
      scope.listen(window, 'pointerup', release, { capture: true }),
      scope.listen(window, 'pointercancel', release, { capture: true }),
      scope.listen(window, 'keydown', reset, { capture: true }),
      scope.listen(window, 'blur', () => pointers.clear()),
    ];
    reset();
    return () => {
      cancel();
      for (const stop of stops) stop();
    };
  }, [busy, check, scope]);
}

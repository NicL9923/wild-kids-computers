import { useEffect, type RefObject } from 'react';
import type { ActivityKit } from '../../../../activityShell/kit.ts';

/** How much further apart, or closer, two fingers move for one zoom step. */
const PINCH_STEP = 1.3;

interface Point {
  readonly x: number;
  readonly y: number;
}

/**
 * Two fingers spreading on an element zoom in one step at a time, and pinching zooms out, around
 * the point between them. A touch screen sends touch events. A trackpad on an iPad sends Safari's
 * gesture events. Both are cancelled, so the page itself never zooms.
 */
export function usePinch(
  kit: Pick<ActivityKit<unknown>, 'scope'>,
  target: RefObject<HTMLElement | null>,
  zoomBy: (delta: number, at?: Point) => void,
): void {
  const { scope } = kit;
  useEffect(() => {
    const element = target.current;
    if (element === null) return undefined;
    /** The finger distance, or the trackpad scale, at the last step. */
    let from: number | null = null;
    let fingers = 0;

    const spread = (now: number, x: number, y: number): void => {
      if (from === null) {
        from = now;
        return;
      }
      const ratio = now / from;
      if (ratio < PINCH_STEP && ratio > 1 / PINCH_STEP) return;
      from = now;
      const box = element.getBoundingClientRect();
      zoomBy(ratio > 1 ? 1 : -1, { x: x - box.left, y: y - box.top });
    };

    const touched = (event: TouchEvent): void => {
      fingers = event.touches.length;
      const [first, second] = [event.touches[0], event.touches[1]];
      if (first === undefined || second === undefined) {
        from = null;
        return;
      }
      event.preventDefault();
      spread(
        Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY),
        (first.clientX + second.clientX) / 2,
        (first.clientY + second.clientY) / 2,
      );
    };

    const gestured = (event: Event & { scale?: number; clientX?: number; clientY?: number }): void => {
      event.preventDefault();
      // With fingers down, the touch events already zoom.
      if (fingers > 0 || event.scale === undefined) return;
      if (event.type === 'gesturestart') from = null;
      spread(event.scale, event.clientX ?? 0, event.clientY ?? 0);
    };

    const stops = [
      ...['touchstart', 'touchmove', 'touchend', 'touchcancel'].map((type) =>
        scope.listen(element, type, touched, { passive: false }),
      ),
      ...['gesturestart', 'gesturechange'].map((type) => scope.listen(element, type, gestured, { passive: false })),
    ];
    return () => {
      for (const stop of stops) stop();
    };
  }, [scope, target, zoomBy]);
}

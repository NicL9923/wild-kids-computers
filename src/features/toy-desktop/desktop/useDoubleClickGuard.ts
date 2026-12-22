import { useMemo, useRef, type MouseEvent, type PointerEvent } from 'react';

/**
 * A double-click does one thing once. Real computers teach children to click twice, so the second
 * click must not open, close, or press whatever the first one put under the pointer.
 *
 * The second click of a pair is dropped when it lands on another control than the first, which
 * covers everything that opens, closes, or navigates without anyone having to remember it. It is
 * also dropped on a control marked `data-once`, one that stays put and would act again. A control
 * pressed over and over on purpose, such as a calculator key, keeps counting.
 */

/**
 * A mouse double-click arrives as a click count. A double-tap does not on every touch screen, so a
 * finger's second tap is also known by how soon and how near it follows the first.
 */
const DOUBLE_TAP_MS = 400;
const DOUBLE_TAP_PX = 24;

interface Press {
  readonly control: Element;
  readonly at: number;
  readonly x: number;
  readonly y: number;
}

export function useDoubleClickGuard() {
  const last = useRef<Press | null>(null);
  const finger = useRef(false);
  return useMemo(
    () => ({
      onPointerDownCapture: (event: PointerEvent) => {
        finger.current = event.pointerType === 'touch';
      },
      onClickCapture: (event: MouseEvent) => {
        // A click from the keyboard has a detail of 0 and is always meant.
        if (event.detail === 0 || !(event.target instanceof Element)) return;
        // The browser passes a label's click on to its control, so the two are one control.
        const control =
          event.target.closest('button, input, textarea, select') ??
          event.target.closest('label')?.control ??
          event.target;
        const before = last.current;
        const press = { control, at: event.timeStamp, x: event.clientX, y: event.clientY };
        last.current = press;
        const second =
          event.detail > 1 ||
          (finger.current &&
            before !== null &&
            press.at - before.at < DOUBLE_TAP_MS &&
            Math.hypot(press.x - before.x, press.y - before.y) < DOUBLE_TAP_PX);
        if (!second || (before?.control === control && control.closest('[data-once]') === null)) return;
        event.preventDefault();
        event.stopPropagation();
      },
    }),
    [],
  );
}

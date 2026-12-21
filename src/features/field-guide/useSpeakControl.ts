import { useCallback, useRef, type FocusEvent, type PointerEvent } from 'react';
import type { SpokenHandle } from '../../core/strings/defineStrings.ts';

export interface SpeakControlProps {
  readonly onPointerMove: (event: PointerEvent<HTMLElement>) => void;
  readonly onPointerLeave: (event: PointerEvent<HTMLElement>) => void;
  readonly onFocus: (event: FocusEvent<HTMLElement>) => void;
  readonly onBlur: (event: FocusEvent<HTMLElement>) => void;
}

/**
 * Returns pointer-move and focus handlers that speak a control label once without restarting the
 * clip when a mouse click focuses the element immediately after hover. Using pointermove instead
 * of pointerenter keeps a newly mounted view's instruction audible when a button appears under a
 * stationary cursor after a click.
 */
export function useSpeakControl(speak: (handle: SpokenHandle) => void, muted = false) {
  const active = useRef<{ target: EventTarget; id: string } | null>(null);
  return useCallback(
    (handle: SpokenHandle): SpeakControlProps => ({
      onPointerMove(event) {
        if (muted || event.pointerType === 'touch') return;
        if (active.current?.target === event.currentTarget && active.current.id === handle.id) return;
        active.current = { target: event.currentTarget, id: handle.id };
        speak(handle);
      },
      onPointerLeave(event) {
        if (active.current?.target === event.currentTarget) active.current = null;
      },
      onFocus(event) {
        if (muted) return;
        if (active.current?.target === event.currentTarget && active.current.id === handle.id) return;
        active.current = { target: event.currentTarget, id: handle.id };
        speak(handle);
      },
      onBlur(event) {
        if (active.current?.target === event.currentTarget) active.current = null;
      },
    }),
    [speak, muted],
  );
}

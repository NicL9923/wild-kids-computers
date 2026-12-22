import { useCallback, useRef, type FocusEvent, type MouseEvent, type PointerEvent } from 'react';
import type { SpokenHandle } from '../../core/strings/defineStrings.ts';

export interface SpeakControlProps {
  readonly onPointerMove: (event: PointerEvent<HTMLElement>) => void;
  readonly onPointerLeave: (event: PointerEvent<HTMLElement>) => void;
  readonly onFocus: (event: FocusEvent<HTMLElement>) => void;
  readonly onBlur: (event: FocusEvent<HTMLElement>) => void;
  readonly onClickCapture: (event: MouseEvent<HTMLElement>) => void;
}

/**
 * Returns handlers that name a control once: when the mouse moves onto it, when it gets focus,
 * or, for a finger, which has no hover, when it is tapped. A click that follows a hover does not
 * say the name again. Using pointermove instead of pointerenter keeps a newly mounted view's
 * instruction first when a button appears under a stationary cursor after a click.
 */
export function useSpeakControl(speakLabel: (handle: SpokenHandle) => void, muted = false) {
  const active = useRef<{ target: EventTarget; id: string } | null>(null);
  return useCallback(
    (handle: SpokenHandle): SpeakControlProps => {
      const name = (target: EventTarget) => {
        if (muted || (active.current?.target === target && active.current.id === handle.id)) return;
        active.current = { target, id: handle.id };
        speakLabel(handle);
      };
      const leave = (target: EventTarget) => {
        if (active.current?.target === target) active.current = null;
      };
      return {
        onPointerMove(event) {
          if (event.pointerType !== 'touch') name(event.currentTarget);
        },
        onPointerLeave: (event) => leave(event.currentTarget),
        onFocus: (event) => name(event.currentTarget),
        onBlur: (event) => leave(event.currentTarget),
        // Capture, so whatever the click itself says comes after the name.
        onClickCapture: (event) => name(event.currentTarget),
      };
    },
    [speakLabel, muted],
  );
}

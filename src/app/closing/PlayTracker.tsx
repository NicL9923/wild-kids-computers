import { useLocation } from '@tanstack/react-router';
import { useEffect } from 'react';
import { isPlayScreen } from '../paths.ts';
import { useSessionStore } from '../session/sessionHooks.ts';

const INPUTS = ['pointerdown', 'pointermove', 'keydown', 'wheel'] as const;
// Before anything on the screen can stop the event.
const LISTEN = { capture: true, passive: true } as const;

/** Tells the session when the child is doing something on a child screen, so idle time is not play. */
export function PlayTracker() {
  const store = useSessionStore();
  const playing = useLocation({ select: (location) => isPlayScreen(location.pathname) });
  useEffect(() => {
    if (!playing) return undefined;
    const note = () => store.notePlay();
    for (const input of INPUTS) document.addEventListener(input, note, LISTEN);
    return () => {
      for (const input of INPUTS) document.removeEventListener(input, note, LISTEN);
      store.pausePlay();
    };
  }, [playing, store]);
  return null;
}

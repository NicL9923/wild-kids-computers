/**
 * What the child is using right now: a finger or a mouse, and whether a real keyboard has been
 * seen. usePlatform() answers a different question, what the device is. A laptop with a touchscreen
 * is a desktop there and can still have a finger in use here.
 */

import { useSyncExternalStore } from 'react';

export interface InputKind {
  /** The last pointer used was a finger or a pencil, or nothing yet on a touch device. */
  readonly touch: boolean;
  /** Show keys to tap: a touch device or a finger in use, and no real key pressed. */
  readonly screenKeys: boolean;
}

interface State {
  /** The device's main pointer is a finger. */
  readonly coarse: boolean;
  /** The last pointer used, or null before the first. */
  readonly pointer: 'mouse' | 'touch' | null;
  readonly hardwareKey: boolean;
}

function startState(): State {
  const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  return { coarse, pointer: null, hardwareKey: false };
}

const kindOf = ({ coarse, pointer, hardwareKey }: State): InputKind => ({
  touch: pointer === null ? coarse : pointer === 'touch',
  screenKeys: !hardwareKey && (coarse || pointer === 'touch'),
});

let state: State | null = null;
let kind: InputKind = { touch: false, screenKeys: false };
const listeners = new Set<() => void>();

function current(): State {
  if (state === null) {
    state = startState();
    kind = kindOf(state);
  }
  return state;
}

function change(next: Partial<State>): void {
  state = { ...current(), ...next };
  const after = kindOf(state);
  if (after.touch === kind.touch && after.screenKeys === kind.screenKeys) return;
  kind = after;
  for (const listener of listeners) listener();
}

if (typeof window !== 'undefined') {
  // The app lives as long as these listeners, so they are never removed.
  window.addEventListener(
    'pointerdown',
    (event: PointerEvent) => change({ pointer: event.pointerType === 'mouse' ? 'mouse' : 'touch' }),
    { capture: true },
  );
  window.addEventListener(
    'keydown',
    (event: KeyboardEvent) => {
      // A system on-screen keyboard reports no key.
      if (event.code !== '' && event.code !== 'Unidentified') change({ hardwareKey: true });
    },
    { capture: true },
  );
}

/** A finger on the keyboard picture asks for keys to tap, such as after a keyboard is unplugged. */
export function offerScreenKeys(): void {
  change({ pointer: 'touch', hardwareKey: false });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function snapshot(): InputKind {
  current();
  return kind;
}

export function useInputKind(): InputKind {
  return useSyncExternalStore(subscribe, snapshot);
}

/** Starts over, for tests. */
export function resetInputKind(): void {
  state = null;
  current();
  for (const listener of listeners) listener();
}

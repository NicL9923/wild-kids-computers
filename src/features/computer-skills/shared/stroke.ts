/**
 * One key stroke, from a real keyboard or the on-screen one, so an activity handles both the same
 * way.
 */

import { useActivityKeys, type ActivityKeyOptions } from '../../../activityShell/activityKeys.ts';
import type { ActivityKit } from '../../../activityShell/kit.ts';

export interface Stroke {
  /** As `KeyboardEvent.key`. */
  readonly key: string;
  /** As `KeyboardEvent.code`. */
  readonly code: string;
  readonly shiftKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  readonly repeat: boolean;
  readonly capsLock: boolean;
  readonly fromScreen: boolean;
  /** The character the stroke types, or null for a key that types nothing and for a shortcut. */
  readonly char: string | null;
  readonly preventDefault: () => void;
}

export interface Modifiers {
  readonly shiftKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
}

const isForeignLetter = (char: string): boolean => /^\p{L}$/u.test(char) && !/^\p{Script=Latin}$/u.test(char);

/**
 * The key as the lessons read it. A letter key of another script, such as Cyrillic or Greek, and a
 * key taken by an input method, count as the letter printed on a US keyboard in that place.
 */
function latinKey(key: string, code: string, shiftKey: boolean): string {
  const letter = /^Key([A-Z])$/.exec(code)?.[1];
  if (letter === undefined) return key;
  if (!isForeignLetter(key) && key !== 'Process' && key !== 'Unidentified') return key;
  return shiftKey ? letter : letter.toLowerCase();
}

export function strokeOf(event: KeyboardEvent): Stroke {
  const key = latinKey(event.key, event.code, event.shiftKey);
  // Ctrl with Alt is AltGr, which types; Ctrl or Command alone make a shortcut.
  const shortcut = event.metaKey || (event.ctrlKey && !event.altKey && !event.getModifierState('AltGraph'));
  return {
    key,
    code: event.code,
    shiftKey: event.shiftKey,
    ctrlKey: event.ctrlKey,
    metaKey: event.metaKey,
    altKey: event.altKey,
    repeat: event.repeat,
    capsLock: event.getModifierState('CapsLock'),
    fromScreen: false,
    char: !shortcut && Array.from(key).length === 1 ? key : null,
    preventDefault: () => event.preventDefault(),
  };
}

export function screenStroke(key: string, code: string, modifiers: Modifiers): Stroke {
  return {
    ...modifiers,
    key,
    code,
    altKey: false,
    repeat: false,
    capsLock: false,
    fromScreen: true,
    char: !modifiers.ctrlKey && !modifiers.metaKey && Array.from(key).length === 1 ? key : null,
    preventDefault: () => undefined,
  };
}

/** `useActivityKeys`, with each press as a stroke. */
export function useTyping(
  kit: Pick<ActivityKit<unknown>, 'scope'>,
  onStroke: (stroke: Stroke) => void,
  options: ActivityKeyOptions = {},
): void {
  useActivityKeys(kit, (event) => onStroke(strokeOf(event)), options);
}

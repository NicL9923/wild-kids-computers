import type { KeyPlace } from '../../shared/layouts.ts';
import type { Stroke } from '../../shared/stroke.ts';
import type { TypedChar } from './level.ts';

/** What a press was, against the character the child should type. */
export type PressKind = 'right' | 'no-shift' | 'extra-shift' | 'caps-lock' | 'other';

/** The parts of a stroke the judgement reads. */
export type ShiftPress = Pick<Stroke, 'key' | 'code' | 'shiftKey' | 'capsLock'>;

/**
 * Judges a press against the character and where this keyboard types it: the right character, the
 * right key without Shift or with Shift it did not need, a letter key while Caps Lock is on, or
 * another key. With Caps Lock on, a letter key is about Caps Lock first, even when it made the
 * right capital: the activity teaches Shift.
 */
export function judge(press: ShiftPress, want: Pick<TypedChar, 'char'>, place: KeyPlace | null): PressKind {
  const letter = want.char.toLowerCase() !== want.char.toUpperCase();
  const there = place !== null && press.code === place.code;
  if (letter && there && press.capsLock) return 'caps-lock';
  if (press.key === want.char) return 'right';
  // A dead key waits for the next letter before it types its sign, so the right one counts.
  if (press.key === 'Dead' && there && press.shiftKey === place.shift) return 'right';
  // The small letter of a wanted capital, on whatever key this layout has it.
  if (letter && press.key === want.char.toLowerCase() && want.char !== press.key) return 'no-shift';
  if (there && press.shiftKey !== place.shift) return place.shift ? 'no-shift' : 'extra-shift';
  return 'other';
}

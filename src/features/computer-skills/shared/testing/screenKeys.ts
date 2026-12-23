import { fireEvent } from '@testing-library/react';

/** Taps a key of the on-screen keyboard with a finger, by its `KeyboardEvent.code`. */
export function tapKey(code: string): void {
  const key = document.querySelector(`.screen-keys button[data-key="${code}"]`);
  if (key === null) throw new Error(`No screen key ${code}`);
  fireEvent.pointerDown(key, { pointerId: 1, pointerType: 'touch' });
  fireEvent.pointerUp(key, { pointerId: 1, pointerType: 'touch' });
}

/** Types a character on the on-screen keyboard: a letter, a capital with Shift, space, or a full stop. */
export function tapChar(char: string): void {
  if (char === ' ') return tapKey('Space');
  if (char === '.') return tapKey('Period');
  if (char === ',') return tapKey('Comma');
  const lower = char.toLowerCase();
  if (!/^[a-z]$/.test(lower)) throw new Error(`No screen key types ${char}`);
  if (char !== lower) tapKey('ShiftLeft');
  return tapKey(`Key${lower.toUpperCase()}`);
}

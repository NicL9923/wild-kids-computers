import { describe, expect, it } from 'vitest';
import { US_LAYOUT } from '../../shared/layouts.ts';
import { judge } from './judge.ts';
import { typedChar } from './level.ts';

const press = (key: string, code: string, { shift = false, capsLock = false } = {}) => ({
  key,
  code,
  shiftKey: shift,
  capsLock,
});
const shift = { shift: true };
const caps = { capsLock: true };

describe('judge', () => {
  it.each([
    ['a capital with Shift', press('A', 'KeyA', shift), 'A', 'right'],
    ['a sign with Shift', press('!', 'Digit1', shift), '!', 'right'],
    ['a small letter in a word', press('e', 'KeyE'), 'e', 'right'],
    ['the letter key without Shift', press('a', 'KeyA'), 'A', 'no-shift'],
    ['the number key without Shift', press('1', 'Digit1'), '!', 'no-shift'],
    ['Shift held for a small letter', press('E', 'KeyE', shift), 'e', 'extra-shift'],
    ['a capital made with Caps Lock', press('A', 'KeyA', caps), 'A', 'caps-lock'],
    [
      'Shift with Caps Lock on, which types a small letter',
      press('a', 'KeyA', { ...shift, ...caps }),
      'A',
      'caps-lock',
    ],
    [
      'a sign with Caps Lock on, which Caps Lock does not change',
      press('!', 'Digit1', { ...shift, ...caps }),
      '!',
      'right',
    ],
    ['another key', press('B', 'KeyB', shift), 'A', 'other'],
    ['another key with Caps Lock on', press('B', 'KeyB', caps), 'A', 'other'],
    ['a dead key where the sign is, with its Shift', press('Dead', 'Quote', shift), '"', 'right'],
    ['a dead key where the sign is, without its Shift', press('Dead', 'Quote'), '"', 'no-shift'],
    ['a dead key somewhere else', press('Dead', 'KeyE', shift), '"', 'other'],
  ])('%s', (_name, event, char, kind) => {
    expect(judge(event, typedChar(char), US_LAYOUT.placeOf(char))).toBe(kind);
  });

  it('asks no Shift of a sign the keyboard types without it', () => {
    const french = { code: 'Slash', shift: false, alt: false };
    expect(judge(press('!', 'Slash'), typedChar('!'), french)).toBe('right');
    expect(judge(press('§', 'Slash', shift), typedChar('!'), french)).toBe('extra-shift');
  });

  it('still judges a press when the keyboard’s place for the character is unknown', () => {
    expect(judge(press('@', 'Digit2', shift), typedChar('@'), null)).toBe('right');
    expect(judge(press('q', 'KeyQ'), typedChar('@'), null)).toBe('other');
  });
});

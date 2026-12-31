import { describe, expect, it } from 'vitest';
import { t } from '../../../core/strings/defineStrings.ts';
import { formatInteger, formatPercent, sayInteger, sayPercent } from './sayNumber.ts';

const spoken = (handles: ReturnType<typeof sayInteger>) => handles.map((h) => h.speech ?? t(h)).join(' ');

describe('sayInteger', () => {
  it.each([
    [0, 'zero'],
    [42, 'forty-two'],
    [100, 'one hundred'],
    [200, 'two hundred'],
    [345, 'three hundred forty-five'],
    [1000, 'one thousand'],
    [-1, 'negative one'],
    [-15, 'negative fifteen'],
    [-250, 'negative two hundred fifty'],
  ])('speaks %i as %s', (value, expected) => {
    expect(spoken(sayInteger(value))).toBe(expected);
  });

  it.each([-1000, 1001, 2.5])('rejects %s', (value) => {
    expect(() => sayInteger(value)).toThrow('sayInteger supports whole numbers from -999 to 1000');
  });
});

describe('formatInteger and percent helpers', () => {
  it('uses a minus sign for negatives and percent sign for percents', () => {
    expect(formatInteger(-8)).toBe('−8');
    expect(formatInteger(350)).toBe('350');
    expect(formatPercent(25)).toBe('25%');
    expect(spoken(sayPercent(75))).toBe('seventy-five percent');
  });
});

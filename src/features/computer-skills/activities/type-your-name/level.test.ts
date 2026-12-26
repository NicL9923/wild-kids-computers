import { describe, expect, it } from 'vitest';
import { MAX_PROFILE_NAME_LENGTH } from '../../../../core/storage/schemas.ts';
import {
  baseChar,
  fitSignText,
  generateLevel,
  matchesNameChar,
  nameChars,
  SAMPLE_NAMES,
  SHOWCASES,
  SIGN_BOUNDS,
} from './level.ts';

describe('type-your-name level', () => {
  it('picks a sample animal name and showcase deterministically for a seed', () => {
    const first = generateLevel(123, 1, 'band-3-5');
    expect(first).toEqual(generateLevel(123, 1, 'band-3-5'));
    expect(SAMPLE_NAMES).toContain(first.sampleName);
    expect(first.help).toBe('key');
  });

  it('rejects out-of-range difficulties', () => {
    expect(() => generateLevel(1, 0, 'band-3-5')).toThrow(/difficulty 1 to 3/);
    expect(() => generateLevel(1, 4, 'band-3-5')).toThrow(/difficulty 1 to 3/);
    expect(() => generateLevel(1, 6, 'band-6-8')).toThrow(/difficulty 1 to 5/);
  });

  it('handles accented letters, spaces, hyphens, non-decomposing letters, and punctuation variants', () => {
    expect(baseChar('é')).toBe('e');
    expect(baseChar('ñ')).toBe('n');
    expect(baseChar('ø')).toBe('o');
    expect(baseChar('Đ')).toBe('D');
    expect(baseChar('’')).toBe("'");
    expect(baseChar('–')).toBe('-');
    expect(baseChar('Zoë')).toBe('Z');
    expect(nameChars('Zoe\u0308')).toEqual(['Z', 'o', 'ë']);
    expect(matchesNameChar('e', 'é', false)).toBe(true);
    expect(matchesNameChar('e', 'É', false)).toBe(false);
    expect(matchesNameChar('e', 'É', true)).toBe(true);
    expect(matchesNameChar('a', 'A', true)).toBe(true);
    expect(matchesNameChar('a', 'A', false)).toBe(false);
    expect(matchesNameChar("'", '’', false)).toBe(true);
    expect(matchesNameChar('o', 'ø', false)).toBe(true);
    expect(matchesNameChar('D', 'Đ', false)).toBe(true);
    expect(matchesNameChar('d', 'Đ', true)).toBe(true);
    expect(matchesNameChar('-', '-', false)).toBe(true);
    expect(matchesNameChar(' ', ' ', false)).toBe(true);
  });

  it('wraps and scales names up to the maximum profile length to fit every showcase', () => {
    const names = ['Fox', 'Mary-Jane', 'Alexandra Williams', 'W'.repeat(MAX_PROFILE_NAME_LENGTH)];
    for (const showcase of SHOWCASES) {
      const bounds = SIGN_BOUNDS[showcase];
      for (const name of names) {
        const fitted = fitSignText(name, showcase);
        expect(fitted.lines.length).toBeGreaterThanOrEqual(1);
        expect(fitted.lines.length).toBeLessThanOrEqual(2);
        expect(fitted.fontSize).toBeGreaterThanOrEqual(10);
        expect(fitted.fontSize).toBeLessThanOrEqual(bounds.singleMaxFont);
        const longest = Math.max(...fitted.lines.map((line) => nameChars(line).length));
        expect(longest * fitted.fontSize * 0.68).toBeLessThanOrEqual(bounds.maxWidth + 1);
      }
    }
  });
});

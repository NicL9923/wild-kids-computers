import { describe, expect, it } from 'vitest';
import { baseChar, generateLevel, matchesNameChar, SAMPLE_NAMES } from './level.ts';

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

  it('handles accented letters, spaces, hyphens, and case rules', () => {
    expect(baseChar('é')).toBe('e');
    expect(baseChar('ñ')).toBe('n');
    expect(baseChar('Zoë')).toBe('Z');
    expect(matchesNameChar('e', 'é', false)).toBe(true);
    expect(matchesNameChar('e', 'É', false)).toBe(false);
    expect(matchesNameChar('e', 'É', true)).toBe(true);
    expect(matchesNameChar('a', 'A', true)).toBe(true);
    expect(matchesNameChar('a', 'A', false)).toBe(false);
    expect(matchesNameChar('-', '-', false)).toBe(true);
    expect(matchesNameChar(' ', ' ', false)).toBe(true);
  });
});

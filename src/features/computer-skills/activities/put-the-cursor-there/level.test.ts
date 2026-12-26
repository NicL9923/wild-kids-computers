import { describe, expect, it } from 'vitest';
import { GAP_WORDS, generateLevel, REPLACE_ITEMS, SENTENCE_GAPS } from './level.ts';

describe('put-the-cursor-there generateLevel', () => {
  it('picks gap words for difficulties 1 to 3 with the caret away from the gap', () => {
    for (let difficulty = 1; difficulty <= 3; difficulty += 1) {
      for (let seed = 1; seed <= 25; seed += 1) {
        const level = generateLevel(seed, difficulty, 'band-6-8');
        expect(level.mode).toBe('gap');
        expect(GAP_WORDS.some((item) => item.id === level.id)).toBe(true);
        expect(level.caret).toBe(level.start.length);
        expect(level.spot).toBeLessThan(level.start.length);
      }
    }
  });

  it('picks sentence gaps for difficulties 4 to 5 and replace-word for 6 to 7', () => {
    const gap = generateLevel(10, 4, 'band-6-8');
    expect(gap.mode).toBe('sentence-gap');
    expect(SENTENCE_GAPS.some((item) => item.id === gap.id)).toBe(true);
    const swap = generateLevel(10, 6, 'band-9-12');
    expect(swap.mode).toBe('replace-word');
    expect(REPLACE_ITEMS.some((item) => item.id === swap.id)).toBe(true);
    expect(swap.caret).toBe(0);
  });

  it('rejects out-of-range difficulties', () => {
    expect(() => generateLevel(1, 0, 'band-6-8')).toThrow(/difficulty 1 to 7/);
    expect(() => generateLevel(1, 8, 'band-9-12')).toThrow(/difficulty 1 to 7/);
  });
});

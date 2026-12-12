import { describe, expect, it } from 'vitest';
import { HABITS, SKIN_TONES, type HabitId } from '../../parts.ts';
import { generateLevel, MAX_DIFFICULTY } from './level.ts';

const YOUNG: readonly HabitId[] = ['wash', 'drink', 'sleep', 'eat'];
const COUNTS = [2, 2, 3, 3, 4] as const;

describe('help your body', () => {
  it('offers the pinned number of pictures at each difficulty', () => {
    expect(MAX_DIFFICULTY).toBe(COUNTS.length);
    for (const [index, count] of COUNTS.entries()) {
      expect(generateLevel(8, index + 1, 'band-3-5').choices).toHaveLength(count);
    }
  });

  it('keeps the first and third difficulties to washing, drinking, sleeping, and eating', () => {
    for (let seed = 0; seed < 40; seed += 1) {
      for (const difficulty of [1, 3]) {
        const level = generateLevel(seed, difficulty, 'band-3-5');
        expect(level.choices.every((choice) => YOUNG.includes(choice))).toBe(true);
      }
    }
  });

  it('shows the answer once, and uses every young habit and later every habit', () => {
    const young = new Set<string>();
    const all = new Set<string>();
    for (let seed = 0; seed < 160; seed += 1) {
      const level = generateLevel(seed, 1, 'band-3-5');
      young.add(level.answer);
      expect(level.choices.filter((choice) => choice === level.answer)).toHaveLength(1);
      expect(new Set(level.choices).size).toBe(level.choices.length);
      expect(level.tone).toBeGreaterThanOrEqual(0);
      expect(level.tone).toBeLessThan(SKIN_TONES);
      all.add(generateLevel(seed, 2, 'band-6-8').answer);
    }
    expect([...young].toSorted()).toEqual([...YOUNG].toSorted());
    expect([...all].toSorted()).toEqual([...HABITS].toSorted());
  });

  it('does not change with the band, and rejects a difficulty it does not have', () => {
    expect(generateLevel(5, 4, 'band-3-5')).toEqual(generateLevel(5, 4, 'band-9-12'));
    expect(() => generateLevel(1, 0, 'band-3-5')).toThrow(/difficulty 1 to 5, not 0/);
    expect(() => generateLevel(1, 6, 'band-3-5')).toThrow(/not 6/);
  });
});

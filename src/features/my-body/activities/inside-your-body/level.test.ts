import { describe, expect, it } from 'vitest';
import { ORGANS, SKIN_TONES, type OrganId } from '../../parts.ts';
import { generateLevel, MAX_DIFFICULTY } from './level.ts';

const YOUNG: readonly OrganId[] = ['heart', 'lungs', 'stomach'];
const COUNTS = [2, 2, 3, 3, 4] as const;

describe('inside your body', () => {
  it('offers the pinned number of pictures at each difficulty', () => {
    expect(MAX_DIFFICULTY).toBe(COUNTS.length);
    for (const [index, count] of COUNTS.entries()) {
      expect(generateLevel(6, index + 1, 'band-6-8').choices).toHaveLength(count);
    }
  });

  it('keeps the first and third difficulties to heart, lungs, and stomach', () => {
    for (let seed = 0; seed < 40; seed += 1) {
      for (const difficulty of [1, 3]) {
        const level = generateLevel(seed, difficulty, 'band-3-5');
        expect(level.choices.every((choice) => YOUNG.includes(choice))).toBe(true);
      }
    }
  });

  it('shows the answer once, from the organ pictures, and uses every young organ', () => {
    const answers = new Set<string>();
    for (let seed = 0; seed < 120; seed += 1) {
      const level = generateLevel(seed, 1, 'band-3-5');
      answers.add(level.answer);
      expect(level.choices.filter((choice) => choice === level.answer)).toHaveLength(1);
      expect(new Set(level.choices).size).toBe(level.choices.length);
      expect(level.tone).toBeGreaterThanOrEqual(0);
      expect(level.tone).toBeLessThan(SKIN_TONES);
      const harder = generateLevel(seed, MAX_DIFFICULTY, 'band-9-12');
      expect(harder.choices.every((choice) => (ORGANS as readonly string[]).includes(choice))).toBe(true);
    }
    expect([...answers].toSorted()).toEqual([...YOUNG].toSorted());
  });

  it('does not change with the band, and rejects a difficulty it does not have', () => {
    expect(generateLevel(2, 4, 'band-6-8')).toEqual(generateLevel(2, 4, 'band-9-12'));
    expect(() => generateLevel(1, 0, 'band-3-5')).toThrow(/difficulty 1 to 5, not 0/);
    expect(() => generateLevel(1, 6, 'band-3-5')).toThrow(/not 6/);
  });
});

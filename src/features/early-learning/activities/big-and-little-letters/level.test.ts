import { describe, expect, it } from 'vitest';
import { lookAlike } from '../../reading/alphabet.ts';
import { generateLevel, LIKE_PAIRS, MAX_DIFFICULTY, UNLIKE_PAIRS, type BigAndLittleLettersLevel } from './level.ts';

const SEEDS = Array.from({ length: 300 }, (_, index) => index * 1_789 + 17);

function problems(level: BigAndLittleLettersLevel): string[] {
  const found: string[] = [];
  if (level.choices.filter((letter) => letter === level.answer).length !== 1) {
    found.push('the answer is not offered once');
  }
  if (new Set(level.choices).size !== level.choices.length) found.push('a letter repeats');
  return found;
}

describe('generateLevel', () => {
  it.each([
    [1, 2],
    [2, 3],
    [3, 3],
    [4, 4],
    [5, 4],
    [6, 5],
  ])('at difficulty %i offers %i unique letters with the answer in every slot', (difficulty, count) => {
    const positions = new Set<number>();
    for (const seed of SEEDS) {
      const level = generateLevel(seed, difficulty, 'band-6-8');
      expect(problems(level), `seed ${String(seed)}`).toEqual([]);
      expect(level.choices).toHaveLength(count);
      positions.add(level.choices.indexOf(level.answer));
    }
    expect([...positions].toSorted((a, b) => a - b)).toEqual(Array.from({ length: count }, (_, i) => i));
  });

  it('starts with matching-shape pairs at difficulty 1 and ends with unlike pairs at difficulty 5', () => {
    const d1 = new Set(SEEDS.map((seed) => generateLevel(seed, 1, 'band-3-5').answer));
    for (const letter of LIKE_PAIRS) expect(d1).toContain(letter);
    for (const letter of d1) expect(LIKE_PAIRS).toContain(letter);

    const d5 = new Set(SEEDS.map((seed) => generateLevel(seed, 5, 'band-6-8').answer));
    for (const letter of UNLIKE_PAIRS) expect(d5).toContain(letter);
    for (const letter of d5) expect(UNLIKE_PAIRS).toContain(letter);
  });

  it('includes look-alike lowercase or uppercase distractors at difficulty 6', () => {
    let nearRounds = 0;
    for (const seed of SEEDS) {
      const level = generateLevel(seed, 6, 'band-6-8');
      if (
        level.choices.some(
          (letter) =>
            letter !== level.answer &&
            (lookAlike(level.answer, letter, 'lower') || lookAlike(level.answer, letter, 'upper')),
        )
      ) {
        nearRounds += 1;
      }
    }
    expect(nearRounds).toBeGreaterThan(SEEDS.length * 0.8);
  });

  it('repeats a round for the same seed', () => {
    expect(generateLevel(8, 3, 'band-6-8')).toEqual(generateLevel(8, 3, 'band-6-8'));
  });

  it.each([0, MAX_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-3-5')).toThrow(/difficulty 1 to 6, not/);
  });
});

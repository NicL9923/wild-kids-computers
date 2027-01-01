import { describe, expect, it } from 'vitest';
import { generateLevel, MAX_DIFFICULTY, type CountToTwentyLevel } from './level.ts';

const SEEDS = Array.from({ length: 240 }, (_, index) => index * 7_919 + 5);

function problems(level: CountToTwentyLevel): string[] {
  const found: string[] = [];
  if (level.missingIndex < 0 || level.missingIndex >= level.track.length) found.push('missingIndex out of bounds');
  if (level.track[level.missingIndex] !== level.answer) found.push('answer does not match missing stone');
  const step = level.direction === 'up' ? 1 : -1;
  for (let index = 1; index < level.track.length; index += 1) {
    if ((level.track[index] ?? 0) - (level.track[index - 1] ?? 0) !== step) found.push('track is not consecutive');
  }
  if (level.track.some((value) => value < 0 || value > 20)) found.push('track leaves 0..20');
  if (level.choices.filter((value) => value === level.answer).length !== 1) found.push('answer not offered once');
  if (new Set(level.choices).size !== level.choices.length) found.push('choice repeats');
  if (level.choices.some((value) => value < 0 || value > 20)) found.push('choice leaves 0..20');
  if (level.choices.some((value, index) => index > 0 && value <= (level.choices[index - 1] ?? -1))) {
    found.push('choices are not strictly ascending');
  }
  return found;
}

describe('count-to-twenty generateLevel', () => {
  it.each([
    [1, 0, 5, 5, 3, 'up'],
    [2, 0, 10, 5, 3, 'up'],
    [3, 0, 12, 6, 3, 'up'],
    [4, 5, 16, 6, 3, 'up'],
    [5, 10, 20, 6, 3, 'up'],
    [6, 0, 20, 6, 4, 'up'],
    [7, 8, 20, 7, 4, 'up'],
    [8, 0, 20, 6, 4, 'down'],
  ] as const)(
    'at difficulty %i builds a fair %i..%i track of length %i with %i choices (%s)',
    (difficulty, min, max, length, choices, direction) => {
      const seenAnswers = new Set<number>();
      for (const seed of SEEDS) {
        const level = generateLevel(seed, difficulty, 'band-3-5');
        expect(problems(level), `seed ${String(seed)}`).toEqual([]);
        expect(level.track).toHaveLength(length);
        expect(level.choices).toHaveLength(choices);
        expect(level.direction).toBe(direction);
        expect(Math.min(...level.track)).toBeGreaterThanOrEqual(min);
        expect(Math.max(...level.track)).toBeLessThanOrEqual(max);
        seenAnswers.add(level.answer);
      }
      expect(seenAnswers.has(min)).toBe(true);
      expect(seenAnswers.has(max)).toBe(true);
    },
  );

  it('includes zero at level 1 and reaches twenty by level 5', () => {
    const level1Answers = new Set(SEEDS.map((seed) => generateLevel(seed, 1, 'band-3-5').answer));
    const level5Answers = new Set(SEEDS.map((seed) => generateLevel(seed, 5, 'band-3-5').answer));
    expect(level1Answers.has(0)).toBe(true);
    expect(level5Answers.has(20)).toBe(true);
  });

  it('is pure for the same seed and changes for another', () => {
    expect(generateLevel(11, 3, 'band-3-5')).toEqual(generateLevel(11, 3, 'band-3-5'));
    expect(generateLevel(11, 3, 'band-3-5')).not.toEqual(generateLevel(12, 3, 'band-3-5'));
  });

  it.each([0, MAX_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-3-5')).toThrow(/difficulty 1 to 8, not/);
  });
});

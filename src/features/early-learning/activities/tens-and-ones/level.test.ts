import { describe, expect, it } from 'vitest';
import { generateLevel, MAX_DIFFICULTY, type TensAndOnesLevel } from './level.ts';

const SEEDS = Array.from({ length: 300 }, (_, index) => index * 3_137 + 5);

function problems(level: TensAndOnesLevel): string[] {
  const found: string[] = [];
  if (level.target < 11 || level.target > 99) found.push('target out of 11..99');
  if (level.tens * 10 + level.ones !== level.target) found.push('tens and ones do not match target');
  if (level.ones < 0 || level.ones > 9) found.push('ones out of 0..9');
  if (level.mode === 'build') {
    if (level.startTens !== 0 || level.startOnes !== 0) found.push('build starts with blocks');
    if (level.choices.length !== 0) found.push('build offers choices');
    if (level.answer !== level.target) found.push('build answer is not target');
  } else {
    if (level.choices.length !== 4) found.push('expected 4 choices');
    if (new Set(level.choices).size !== 4) found.push('choices repeat');
    if (level.choices.filter((c) => c === level.answer).length !== 1) found.push('answer not offered once');
  }
  if (level.mode === 'trade') {
    if (level.startOnes < 10 || level.startOnes > 19) found.push('trade startOnes not 10..19');
    if (level.startTens * 10 + level.startOnes !== level.target)
      found.push('trade starting blocks do not equal target');
    if (level.startTens + 1 !== level.tens) found.push('trading does not yield target tens');
  }
  return found;
}

describe('generateLevel', () => {
  it.each([
    [1, 'build', 11, 29],
    [2, 'build', 20, 59],
    [3, 'read', 11, 59],
    [4, 'build', 40, 99],
    [5, 'trade', 12, 49],
    [6, 'trade', 50, 99],
  ] as const)('at difficulty %i generates fair %s rounds in %i..%i', (difficulty, mode, min, max) => {
    for (const seed of SEEDS) {
      const level = generateLevel(seed, difficulty, 'band-6-8');
      expect(problems(level), `seed ${String(seed)}`).toEqual([]);
      expect(level.mode).toBe(mode);
      expect(level.target).toBeGreaterThanOrEqual(min);
      expect(level.target).toBeLessThanOrEqual(max);
    }
  });

  it('asks for both tens and ones in read rounds', () => {
    const asks = new Set(SEEDS.map((seed) => generateLevel(seed, 3, 'band-6-8').ask));
    expect([...asks].toSorted()).toEqual(['ones', 'tens']);
  });

  it('never leaves a build round with zero ones at difficulty 1', () => {
    for (const seed of SEEDS) {
      expect(generateLevel(seed, 1, 'band-6-8').ones).toBeGreaterThan(0);
    }
  });

  it('repeats a round for the same seed', () => {
    expect(generateLevel(7, 5, 'band-6-8')).toEqual(generateLevel(7, 5, 'band-6-8'));
  });

  it.each([0, MAX_DIFFICULTY + 1, 2.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-6-8')).toThrow(/difficulty 1 to 6, not/);
  });
});

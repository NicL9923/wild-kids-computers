import { describe, expect, it } from 'vitest';
import { CRITTERS, generateLevel, MAX_DIFFICULTY, POSITIONS_FOR_PLACE, type WhereIsItLevel } from './level.ts';

const SEEDS = Array.from({ length: 240 }, (_, index) => index * 6_143 + 11);

function problems(level: WhereIsItLevel): string[] {
  const found: string[] = [];
  if (!POSITIONS_FOR_PLACE[level.place].includes(level.prep)) {
    found.push(`${level.prep} is not physically valid for ${level.place}`);
  }
  if (level.spots.filter((spot) => spot === level.prep).length !== 1) {
    found.push('target spot is not offered once');
  }
  if (new Set(level.spots).size !== level.spots.length) found.push('spot repeats');
  for (const spot of level.spots) {
    if (!POSITIONS_FOR_PLACE[level.place].includes(spot)) found.push(`invalid spot ${spot} for ${level.place}`);
  }
  return found;
}

describe('where-is-it generateLevel', () => {
  it.each([
    [1, 2],
    [2, 3],
    [3, 3],
    [4, 4],
    [5, 4],
    [6, 5],
  ])('at difficulty %i offers %i valid spots for every seed', (difficulty, spots) => {
    for (const seed of SEEDS) {
      const level = generateLevel(seed, difficulty, 'band-3-5');
      expect(problems(level), `seed ${String(seed)}`).toEqual([]);
      expect(level.spots).toHaveLength(spots);
    }
  });

  it('covers under, behind, next to, in front of, on, and in across levels', () => {
    const seen = new Set(SEEDS.map((seed) => generateLevel(seed, 4, 'band-3-5').prep));
    expect([...seen].toSorted()).toEqual(['behind', 'in', 'in-front-of', 'next-to', 'on', 'under']);
  });

  it('uses every critter across rounds', () => {
    const seen = new Set(SEEDS.map((seed) => generateLevel(seed, 2, 'band-3-5').critter));
    expect([...seen].toSorted()).toEqual([...CRITTERS].toSorted());
  });

  it('is pure for the same seed and changes for another', () => {
    expect(generateLevel(8, 3, 'band-3-5')).toEqual(generateLevel(8, 3, 'band-3-5'));
    expect(generateLevel(8, 3, 'band-3-5')).not.toEqual(generateLevel(9, 3, 'band-3-5'));
  });

  it.each([0, MAX_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-3-5')).toThrow(/difficulty 1 to 6, not/);
  });
});

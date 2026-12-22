import { describe, expect, it } from 'vitest';
import type { Band } from '../../../../core/bands.ts';
import activity from './activity.ts';
import { generateLevel, POP_UP_COUNTS } from './level.ts';

const SEEDS = Array.from({ length: 200 }, (_, index) => index * 7_919 + 11);

function rangeOf(band: Band): { min: number; max: number } {
  if (activity.kind !== 'rounds') throw new Error('pop-ups-and-tricks is a rounds activity');
  const range = activity.difficulty[band];
  if (range === undefined) throw new Error(`no range for ${band}`);
  return range;
}

describe.each(activity.bands)('generateLevel for %s', (band) => {
  const { min, max } = rangeOf(band);

  it.each([min, max])('makes a round of different pop-ups at difficulty %d', (difficulty) => {
    for (const seed of SEEDS) {
      const { popUps } = generateLevel(seed, difficulty, band);
      expect(popUps).toHaveLength(POP_UP_COUNTS[difficulty - 1] ?? 0);
      expect(new Set(popUps).size).toBe(popUps.length);
      expect(generateLevel(seed, difficulty, band).popUps).toEqual(popUps);
    }
  });

  it('asks for more as difficulty rises', () => {
    expect(generateLevel(1, max, band).popUps.length).toBeGreaterThan(generateLevel(1, min, band).popUps.length);
  });
});

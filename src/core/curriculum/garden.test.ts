import { describe, expect, it } from 'vitest';
import { BANDS } from '../bands.ts';
import { makeGarden, nextGardenSeed, solveGarden, walkGarden, type Garden } from './garden.ts';

const seeds = Array.from({ length: 400 }, (_, seed) => seed);
const shape = (garden: Garden) => JSON.stringify([garden.flower, garden.rocks.toSorted((a, b) => a - b)]);

describe.each(BANDS)('the coding garden for %s', (band) => {
  it('can always be solved within the program box, using only the arrows it offers', () => {
    for (const seed of seeds) {
      const garden = makeGarden(band, seed);
      const program = solveGarden(garden);
      expect(program, `seed ${seed}`).not.toBeNull();
      expect(program?.length).toBeGreaterThanOrEqual(2);
      expect(program?.length).toBeLessThanOrEqual(garden.limit);
      expect(program?.every((move) => garden.moves.includes(move))).toBe(true);
      expect(walkGarden(garden, program ?? []).at(-1)).toBe(garden.flower);
      expect(garden.rocks).not.toContain(garden.flower);
      expect(garden.rocks).not.toContain(garden.start);
    }
  });

  it('always moves on to a garden that looks different', () => {
    for (const seed of [...seeds.slice(0, 100), 2 ** 32 - 1]) {
      expect(shape(makeGarden(band, nextGardenSeed(band, seed)))).not.toBe(shape(makeGarden(band, seed)));
    }
  });

  it('repeats for a seed and varies between seeds', () => {
    expect(makeGarden(band, 11)).toEqual(makeGarden(band, 11));
    expect(new Set(seeds.map((seed) => shape(makeGarden(band, seed)))).size).toBeGreaterThanOrEqual(5);
  });
});

describe('walking a garden', () => {
  const garden: Garden = { width: 3, height: 2, start: 3, flower: 2, rocks: [1], limit: 4, moves: ['right', 'up'] };

  it('stops at a rock or an edge instead of passing through', () => {
    expect(walkGarden(garden, ['up', 'right', 'right'])).toEqual([3, 0]);
    expect(walkGarden(garden, ['right', 'right', 'right'])).toEqual([3, 4, 5]);
  });

  it('finds the way around the rock, and says when there is none', () => {
    expect(solveGarden(garden)).toEqual(['right', 'right', 'up']);
    expect(solveGarden({ ...garden, rocks: [1, 5] })).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { generateLevel, MAX_DIFFICULTY, SPOT_PICTURES, spotKey, spotsOf, type FindTheSpotLevel } from './level.ts';

const SEEDS = Array.from({ length: 300 }, (_, index) => index * 5_101 + 3);

function problems(level: FindTheSpotLevel): string[] {
  const found: string[] = [];
  for (const spot of [...level.pictureSpots, ...level.targets, ...level.choices, level.targetSpot]) {
    if (spot.across < 1 || spot.across > level.size || spot.up < 1 || spot.up > level.size) {
      found.push(`spot ${spotKey(spot)} outside 1..${String(level.size)}`);
    }
  }
  if (level.mode === 'paint') {
    if (level.targets.length < 6 || level.targets.length > 10) {
      found.push(`expected 6..10 squares, got ${String(level.targets.length)}`);
    }
    if (new Set(level.targets.map(spotKey)).size !== level.targets.length) {
      found.push('target square repeats');
    }
  } else {
    if (level.choices.length !== 4) found.push('expected 4 choices');
    if (new Set(level.choices.map(spotKey)).size !== 4) found.push('choice repeats');
    if (level.choices.filter((s) => spotKey(s) === spotKey(level.targetSpot)).length !== 1) {
      found.push('answer not offered once');
    }
  }
  return found;
}

describe('SPOT_PICTURES', () => {
  it('has valid square grids with at least 6 filled squares', () => {
    for (const [sizeKey, pics] of Object.entries(SPOT_PICTURES)) {
      const size = Number(sizeKey);
      for (const pic of pics) {
        expect(pic.rows).toHaveLength(size);
        for (const row of pic.rows) {
          expect(row).toHaveLength(size);
          expect(row).toMatch(/^[#.]+$/);
        }
        expect(spotsOf(pic.rows).length).toBeGreaterThanOrEqual(6);
      }
    }
  });
});

describe('generateLevel', () => {
  it.each([1, 2, 3, 4, 5, 6])('produces fair rounds at difficulty %i', (difficulty) => {
    for (const seed of SEEDS) {
      expect(problems(generateLevel(seed, difficulty, 'band-9-12')), `seed ${String(seed)}`).toEqual([]);
    }
  });

  it('includes the swapped pair (up, across) as a distractor in name rounds when across !== up', () => {
    const offDiagonal = SEEDS.slice(0, 100)
      .map((seed) => generateLevel(seed, 5, 'band-9-12'))
      .filter((level) => level.targetSpot.across !== level.targetSpot.up);
    expect(offDiagonal.length).toBeGreaterThan(0);
    for (const level of offDiagonal) {
      expect(level.choices.some((s) => s.across === level.targetSpot.up && s.up === level.targetSpot.across)).toBe(
        true,
      );
    }
  });

  it.each([0, MAX_DIFFICULTY + 1, 2.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-9-12')).toThrow(/difficulty 1 to 6, not/);
  });
});

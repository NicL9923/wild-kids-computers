import { describe, expect, it } from 'vitest';
import { coordKey, generateLevel, MAX_AXES_DIFFICULTY, type AxesLevel } from './level.ts';

const SEEDS = Array.from({ length: 200 }, (_, index) => index * 3_989 + 11);

function problems(level: AxesLevel): string[] {
  const found: string[] = [];
  const check = (c: { x: number; y: number }) =>
    c.x < level.minCoord || c.x > level.maxCoord || c.y < level.minCoord || c.y > level.maxCoord;
  if (check(level.target)) found.push('target out of bounds');
  if (level.mode === 'name') {
    if (level.choices.length !== 4) found.push('name mode needs 4 choices');
    if (new Set(level.choices.map(coordKey)).size !== 4) found.push('duplicate choice');
    if (level.choices.filter((c) => coordKey(c) === coordKey(level.target)).length !== 1) {
      found.push('target not offered once');
    }
    if (level.choices.some(check)) found.push('choice out of bounds');
  }
  if (level.mode === 'reflect') {
    if (level.reflect === undefined) found.push('missing reflect data');
    else {
      const { from, axis } = level.reflect;
      const expected = axis === 'x' ? { x: from.x, y: -from.y } : { x: -from.x, y: from.y };
      if (coordKey(expected) !== coordKey(level.target)) found.push('wrong reflection');
      if (coordKey(from) === coordKey(level.target)) found.push('reflection did not move');
    }
  }
  return found;
}

describe('generateLevel', () => {
  it.each(Array.from({ length: MAX_AXES_DIFFICULTY }, (_, index) => index + 1))(
    'produces fair rounds at difficulty %i',
    (difficulty) => {
      for (const seed of SEEDS) {
        expect(problems(generateLevel(seed, difficulty, 'band-9-12')), `seed ${String(seed)}`).toEqual([]);
      }
    },
  );

  it('starts from origin 0 in Quadrant 1 and expands to four quadrants and reflections', () => {
    expect(generateLevel(1, 1, 'band-9-12').minCoord).toBe(0);
    const q4 = SEEDS.map((seed) => generateLevel(seed, 5, 'band-9-12'));
    expect(q4.every((l) => l.minCoord === -2 && l.maxCoord === 2)).toBe(true);
    expect(q4.some((l) => l.target.x < 0 || l.target.y < 0)).toBe(true);
    expect(generateLevel(1, 7, 'band-9-12').mode).toBe('reflect');
  });

  it('is pure and rejects invalid difficulties', () => {
    expect(generateLevel(7, 5, 'band-9-12')).toEqual(generateLevel(7, 5, 'band-9-12'));
    expect(() => generateLevel(1, 0, 'band-9-12')).toThrow(/difficulty 1 to 7/);
    expect(() => generateLevel(1, MAX_AXES_DIFFICULTY + 1, 'band-9-12')).toThrow(/difficulty 1 to 7/);
  });
});

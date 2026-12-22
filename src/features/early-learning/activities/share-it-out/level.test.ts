import { describe, expect, it } from 'vitest';
import { generateLevel, MAX_SHARE_DIFFICULTY, shareKey, type ShareLevel } from './level.ts';

const SEEDS = Array.from({ length: 500 }, (_, index) => index * 7_919 + 11);
const levels = (difficulty: number) => SEEDS.map((seed) => generateLevel(seed, difficulty, 'band-9-12'));
const problems = (level: ShareLevel): string[] => {
  const found: string[] = [];
  if (level.total !== level.groups * level.answer + level.left) found.push('the shares do not add up');
  if (level.left >= level.groups) found.push('enough is left to share again');
  if (level.total > 100) found.push('the total has no clip');
  const offered = level.left === 0 ? level.choices.map(String) : level.pairs.map(shareKey);
  const right = level.left === 0 ? String(level.answer) : shareKey({ each: level.answer, left: level.left });
  if (offered.filter((each) => each === right).length !== 1) found.push('the answer is not offered once');
  if (new Set(offered).size !== 4) found.push('there are not four different choices');
  return found;
};

describe('generateLevel', () => {
  it.each([1, 2, 3, 4, 5, 6])('shares fairly at difficulty %i', (difficulty) => {
    for (const level of levels(difficulty)) expect(problems(level), JSON.stringify(level)).toEqual([]);
  });

  // The design table: what shows and whether things are left over, per difficulty.
  it.each([
    [1, 'things', false],
    [2, 'things', false],
    [3, 'both', false],
    [4, 'fact', false],
    [5, 'things', true],
    [6, 'fact', true],
  ])('at difficulty %i shows %s, left over %s', (difficulty, show, remainder) => {
    for (const level of levels(difficulty)) {
      expect(level.show).toBe(show);
      expect(level.left > 0).toBe(remainder);
    }
  });

  it('puts the pair that is right in every place', () => {
    const places = new Set(
      levels(5).map((level) => level.pairs.findIndex((pair) => pair.each === level.answer && pair.left === level.left)),
    );
    expect([...places].toSorted((a, b) => a - b)).toEqual([0, 1, 2, 3]);
  });

  it('repeats a round for the same seed', () => {
    expect(generateLevel(3, 5, 'band-9-12')).toEqual(generateLevel(3, 5, 'band-9-12'));
  });

  it.each([0, MAX_SHARE_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-9-12')).toThrow(
      `Share it out has difficulty 1 to 6, not ${String(difficulty)}.`,
    );
  });
});

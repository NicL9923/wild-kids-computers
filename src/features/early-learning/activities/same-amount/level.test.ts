import { describe, expect, it } from 'vitest';
import { fractionKey, sameValue } from '../fractions/level.ts';
import { generateLevel, MAX_SAME_DIFFICULTY, MOST_PARTS, type SameLevel } from './level.ts';
import { spokenFraction } from './names.ts';

const SEEDS = Array.from({ length: 500 }, (_, index) => index * 7_919 + 11);
const levels = (difficulty: number) => SEEDS.map((seed) => generateLevel(seed, difficulty, 'band-9-12'));

/** How many of the offered answers show the same amount as the fraction shown. */
function rightOffered(level: SameLevel): number {
  if (level.mode === 'count') return level.choices.filter((parts) => parts === level.equal.numerator).length;
  const offered = level.mode === 'picture' ? level.pictures.map((each) => each.fraction) : level.fractions;
  return offered.filter((each) => each !== null && sameValue(each, level.target)).length;
}

const offered = (level: SameLevel) => level.pictures.length + level.fractions.length + level.choices.length;

describe('generateLevel', () => {
  it.each([1, 2, 3, 4, 5, 6])('offers one right answer among different ones at difficulty %i', (difficulty) => {
    for (const level of levels(difficulty)) {
      const seen = JSON.stringify(level);
      expect(sameValue(level.target, level.equal), seen).toBe(true);
      expect(rightOffered(level), seen).toBe(1);
      expect(offered(level), seen).toBe(level.mode === 'picture' ? 3 : 4);
      for (const each of [level.target, level.equal, ...level.fractions]) {
        expect(each.denominator, seen).toBeLessThanOrEqual(MOST_PARTS);
        expect(() => spokenFraction(each), fractionKey(each)).not.toThrow();
      }
    }
  });

  // The design table: what the child does, and whether pictures show from the start.
  it.each([
    [1, 'picture', true],
    [2, 'picture', true],
    [3, 'count', true],
    [4, 'choose', true],
    [5, 'count', false],
    [6, 'fewest', false],
  ])('at difficulty %i asks for %s, pictures %s', (difficulty, mode, pictures) => {
    for (const level of levels(difficulty)) {
      expect(level.mode).toBe(mode);
      expect(level.showPictures).toBe(pictures);
      // Fewest parts goes down; every other way goes up.
      expect(level.equal.denominator < level.target.denominator).toBe(mode === 'fewest');
    }
  });

  it('puts the right choice in every place', () => {
    const places = new Set(levels(4).map((level) => level.fractions.map(fractionKey).indexOf(String(level.answer))));
    expect([...places].toSorted((a, b) => a - b)).toEqual([0, 1, 2, 3]);
  });

  it('repeats a round for the same seed', () => {
    expect(generateLevel(3, 4, 'band-9-12')).toEqual(generateLevel(3, 4, 'band-9-12'));
  });

  it.each([0, MAX_SAME_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-9-12')).toThrow(
      `Same amount has difficulty 1 to 6, not ${String(difficulty)}.`,
    );
  });
});

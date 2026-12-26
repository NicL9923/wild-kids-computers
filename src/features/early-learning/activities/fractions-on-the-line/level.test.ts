import { describe, expect, it } from 'vitest';
import { sameValue } from '../fractions/level.ts';
import { asMixed, generateLevel, MAX_DIFFICULTY, walkTo, type FractionLineLevel } from './level.ts';

const SEEDS = Array.from({ length: 400 }, (_, index) => index * 4_993 + 13);

function problems(level: FractionLineLevel): string[] {
  const found: string[] = [];
  if (level.marks.length !== level.maxWhole * level.denominator + 1) found.push('wrong mark count');
  if (level.marks[level.target]?.labeled !== false) found.push('target mark is already labeled');
  if (level.mode === 'place') {
    if (level.choices.length !== 0) found.push('place round should not have choices');
    if (!sameValue(level.marks[level.target]?.value ?? { numerator: -1, denominator: 1 }, level.answer)) {
      found.push('target mark does not match answer');
    }
  } else if (level.mode === 'read') {
    if (level.choices.length !== 4) found.push('read round should have 4 choices');
    if (level.choices.filter((c) => sameValue(c, level.answer)).length !== 1) {
      found.push('answer value not offered exactly once');
    }
  } else {
    if (level.choices.length !== 2) found.push('compare round should have 2 choices');
    if (level.second === undefined) found.push('compare round missing second line');
    const [first, second] = level.choices;
    if (first === undefined || second === undefined || sameValue(first, second)) {
      found.push('compare fractions must differ');
    }
    if (
      first !== undefined &&
      second !== undefined &&
      Math.max(first.numerator / first.denominator, second.numerator / second.denominator) !==
        level.answer.numerator / level.answer.denominator
    ) {
      found.push('compare answer is not the greater fraction');
    }
  }
  return found;
}

describe('generateLevel', () => {
  it.each([1, 2, 3, 4, 5, 6, 7])('produces fair rounds at difficulty %i', (difficulty) => {
    for (const seed of SEEDS) {
      const level = generateLevel(seed, difficulty, 'band-9-12');
      expect(problems(level), `seed ${String(seed)}`).toEqual([]);
    }
  });

  it('uses 0 to 1 through level 4 and 0 to 2 at levels 5 and 6', () => {
    for (const seed of SEEDS.slice(0, 50)) {
      expect(generateLevel(seed, 1, 'band-6-8').maxWhole).toBe(1);
      expect(generateLevel(seed, 4, 'band-9-12').maxWhole).toBe(1);
      expect(generateLevel(seed, 5, 'band-9-12').maxWhole).toBe(2);
      expect(generateLevel(seed, 6, 'band-9-12').maxWhole).toBe(2);
    }
  });

  it('offers at least two selectable marks on every placement round, including level 1 seed 0', () => {
    const first = generateLevel(0, 1, 'band-6-8');
    expect(first.mode).toBe('place');
    expect(first.marks.filter((m) => !m.labeled).length).toBeGreaterThanOrEqual(2);
    for (const difficulty of [1, 2, 4, 5]) {
      for (let seed = 0; seed < 500; seed += 1) {
        const level = generateLevel(seed, difficulty, 'band-6-8');
        expect(level.mode).toBe('place');
        expect(level.marks.filter((m) => !m.labeled).length, `level ${difficulty} seed ${seed}`).toBeGreaterThanOrEqual(
          2,
        );
      }
    }
  });

  it('walks from the nearest whole number to the target', () => {
    for (const seed of SEEDS.slice(0, 50)) {
      const level = generateLevel(seed, 5, 'band-9-12');
      const walk = walkTo(level);
      expect(walk[0]?.labeled).toBe(true);
      expect(walk.at(-1)?.index).toBe(level.target);
    }
  });

  it.each([
    [{ numerator: 0, denominator: 4 }, 0, null],
    [{ numerator: 3, denominator: 4 }, 0, { numerator: 3, denominator: 4 }],
    [{ numerator: 4, denominator: 4 }, 1, null],
    [{ numerator: 7, denominator: 4 }, 1, { numerator: 3, denominator: 4 }],
  ])('splits %j into mixed number', (input, whole, part) => {
    expect(asMixed(input)).toEqual({ whole, part });
  });

  it.each([0, MAX_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-9-12')).toThrow(/difficulty 1 to 7, not/);
  });
});

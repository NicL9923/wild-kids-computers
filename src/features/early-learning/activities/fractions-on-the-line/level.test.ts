import { describe, expect, it } from 'vitest';
import { sameValue } from '../fractions/level.ts';
import { asMixed, generateLevel, MAX_DIFFICULTY, walkTo, type FractionLineLevel } from './level.ts';

const SEEDS = Array.from({ length: 300 }, (_, index) => index * 4_993 + 13);

function problems(level: FractionLineLevel): string[] {
  const found: string[] = [];
  if (level.marks.length !== level.maxWhole * level.denominator + 1) found.push('wrong mark count');
  if (level.marks[level.target]?.labeled !== false) found.push('target mark is already labeled');
  if (level.mode === 'place') {
    if (level.choices.length !== 0) found.push('place round should not have choices');
    if (!sameValue(level.marks[level.target]?.value ?? { numerator: -1, denominator: 1 }, level.answer)) {
      found.push('target mark does not match answer');
    }
  } else if (level.mode === 'jump') {
    if (level.jump === undefined) found.push('jump round missing jump data');
    else {
      const startVal = level.jump.start.numerator / level.jump.start.denominator;
      const deltaVal = level.jump.delta.numerator / level.jump.delta.denominator;
      const expected = level.jump.operation === 'add' ? startVal + deltaVal : startVal - deltaVal;
      const actual = level.answer.numerator / level.answer.denominator;
      if (Math.abs(expected - actual) > 1e-9) found.push('jump arithmetic mismatch');
      if (level.jump.startIndex === level.target) found.push('jump did not move');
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
  it.each(Array.from({ length: MAX_DIFFICULTY }, (_, index) => index + 1))(
    'produces fair rounds at difficulty %i',
    (difficulty) => {
      for (const seed of SEEDS) {
        const level = generateLevel(seed, difficulty, 'band-9-12');
        expect(problems(level), `seed ${String(seed)}`).toEqual([]);
      }
    },
  );

  it('honors declared maxWhole at every tier including tier 7 compare', () => {
    for (const seed of SEEDS.slice(0, 80)) {
      expect(generateLevel(seed, 1, 'band-6-8').maxWhole).toBe(1);
      expect(generateLevel(seed, 4, 'band-9-12').maxWhole).toBe(1);
      expect(generateLevel(seed, 5, 'band-9-12').maxWhole).toBe(2);
      expect(generateLevel(seed, 6, 'band-9-12').maxWhole).toBe(2);
      expect(generateLevel(seed, 7, 'band-9-12').maxWhole).toBe(1);
      expect(generateLevel(seed, 8, 'band-9-12').maxWhole).toBe(1);
      expect(generateLevel(seed, 9, 'band-9-12').maxWhole).toBe(1);
      expect(generateLevel(seed, 10, 'band-9-12').maxWhole).toBe(2);
    }
  });

  it('adds and subtracts eighths and unlike denominators on tiers 8 to 10', () => {
    const ops8 = new Set(SEEDS.map((seed) => generateLevel(seed, 8, 'band-9-12').jump?.operation));
    expect([...ops8].toSorted((a, b) => String(a).localeCompare(String(b)))).toEqual(['add', 'subtract']);
    expect(SEEDS.some((seed) => generateLevel(seed, 8, 'band-9-12').denominator === 8)).toBe(true);

    for (const difficulty of [9, 10] as const) {
      for (const seed of SEEDS.slice(0, 60)) {
        const level = generateLevel(seed, difficulty, 'band-9-12');
        expect(level.mode).toBe('jump');
        expect(level.jump?.unlike).toBe(true);
        expect(level.jump?.start.denominator).not.toBe(level.jump?.delta.denominator);
      }
    }
  });

  it('walks from jump start to target on jump rounds', () => {
    for (const seed of SEEDS.slice(0, 50)) {
      const level = generateLevel(seed, 8, 'band-9-12');
      const walk = walkTo(level);
      expect(walk[0]?.index).toBe(level.jump?.startIndex);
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
    expect(() => generateLevel(1, difficulty, 'band-9-12')).toThrow(
      new RegExp(`difficulty 1 to ${String(MAX_DIFFICULTY)}, not`),
    );
  });
});

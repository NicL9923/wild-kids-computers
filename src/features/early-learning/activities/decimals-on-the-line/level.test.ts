import { describe, expect, it } from 'vitest';
import definition from './activity.ts';
import { decimalDigits, generateLevel, MARKS, MAX_DECIMAL_DIFFICULTY, walkTo, type DecimalLevel } from './level.ts';

const SEEDS = Array.from({ length: 500 }, (_, index) => index * 7_919 + 11);
const levels = (difficulty: number) => SEEDS.map((seed) => generateLevel(seed, difficulty, 'band-9-12'));

function problems(level: DecimalLevel): string[] {
  const found: string[] = [];
  if (level.marks.length !== MARKS) found.push('the line does not have ten steps');
  if (level.marks.some((mark) => mark.value < 0 || mark.value > 10 * 10 ** level.places))
    found.push('the line leaves 0 to 10');
  if (level.marks[level.target]?.value !== level.answer) found.push('the target is not the answer');
  if (level.marks[level.target]?.labeled !== false) found.push('the target shows its number');
  if (level.mode === 'read' && level.choices.filter((each) => each === level.answer).length !== 1)
    found.push('the answer is not offered once');
  if (level.mode === 'read' && new Set(level.choices).size !== 4) found.push('not four choices');
  if (level.mode === 'place' && level.choices.length > 0) found.push('a place round offers numbers');
  return found;
}

describe('generateLevel', () => {
  it.each([1, 2, 3, 4, 5, 6])('makes a fair line at difficulty %i', (difficulty) => {
    for (const level of levels(difficulty)) expect(problems(level), JSON.stringify(level)).toEqual([]);
  });

  // The design table: what the child does, and the digits after the point.
  it.each([
    [1, 'read', 1],
    [2, 'place', 1],
    [3, 'read', 1],
    [4, 'read', 2],
    [5, 'place', 2],
    [6, 'read', 2],
  ])('at difficulty %i asks to %s with %i places', (difficulty, mode, places) => {
    for (const level of levels(difficulty)) expect([level.mode, level.places]).toEqual([mode, places]);
  });

  it('stays under one at first, and goes past one at the top', () => {
    expect(levels(4).every((level) => level.answer < 100)).toBe(true);
    expect(levels(6).every((level) => level.answer > 100)).toBe(true);
  });

  it('repeats a round for the same seed', () => {
    expect(generateLevel(3, 4, 'band-9-12')).toEqual(generateLevel(3, 4, 'band-9-12'));
  });

  it.each([0, MAX_DECIMAL_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-9-12')).toThrow(
      `Decimals on the line has difficulty 1 to 6, not ${String(difficulty)}.`,
    );
  });
});

describe('decimalDigits', () => {
  it.each([
    [7, 1, 0, [7]],
    [47, 2, 0, [4, 7]],
    [5, 2, 0, [0, 5]],
    [30, 2, 0, [3, 0]],
    [100, 1, 10, [0]],
    [325, 2, 3, [2, 5]],
  ] as const)('writes %i with %i places', (value, places, whole, digits) => {
    expect(decimalDigits(value, places)).toEqual({ whole, digits });
  });
});

describe('walkTo', () => {
  it('counts from the nearer written mark, five marks at most on a line with its middle written', () => {
    for (const level of levels(1)) {
      const walk = walkTo(level);
      expect(walk.at(-1)?.value).toBe(level.answer);
      expect(walk[0]?.labeled).toBe(true);
      expect(walk.length).toBeLessThanOrEqual(4);
    }
  });
});

describe('the question a level asks', () => {
  it('tells tenths from hundredths', () => {
    const keys = new Map<string, number>();
    for (let difficulty = 1; difficulty <= MAX_DECIMAL_DIFFICULTY; difficulty += 1) {
      for (const level of levels(difficulty)) {
        const key = definition.kind === 'rounds' ? definition.questionKey?.(level) : undefined;
        if (key === undefined) throw new Error('Decimals on the line names its questions');
        expect(keys.get(key) ?? level.places, key).toBe(level.places);
        keys.set(key, level.places);
      }
    }
  });
});

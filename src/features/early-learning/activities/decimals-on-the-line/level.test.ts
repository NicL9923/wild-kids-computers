import { describe, expect, it } from 'vitest';
import definition from './activity.ts';
import { decimalDigits, generateLevel, MARKS, MAX_DECIMAL_DIFFICULTY, walkTo, type DecimalLevel } from './level.ts';

const SEEDS = Array.from({ length: 300 }, (_, index) => index * 7_919 + 11);
const levels = (difficulty: number) => SEEDS.map((seed) => generateLevel(seed, difficulty, 'band-9-12'));

function problems(level: DecimalLevel): string[] {
  const found: string[] = [];
  if (level.marks.length !== MARKS) found.push('the line does not have ten steps');
  if (level.mode === 'compare') {
    if (level.compare === undefined) found.push('compare round missing compare data');
    else {
      const vals = level.compare.items.map((item) => item.hundredths);
      if (new Set(vals).size !== vals.length) found.push('duplicate compare values');
      if (Math.max(...vals) !== level.answer) found.push('answer is not greatest decimal');
    }
    return found;
  }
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
  it.each(Array.from({ length: MAX_DECIMAL_DIFFICULTY }, (_, index) => index + 1))(
    'makes a fair round at difficulty %i',
    (difficulty) => {
      for (const level of levels(difficulty)) expect(problems(level), JSON.stringify(level)).toEqual([]);
    },
  );

  it('mixes length traps (e.g. 0.4 > 0.35) with non-traps in compare rounds', () => {
    for (const difficulty of [6, 7, 8] as const) {
      const rounds = levels(difficulty);
      expect(rounds.every((level) => level.mode === 'compare')).toBe(true);
      expect(rounds.some((level) => level.compare?.isLengthTrap === true)).toBe(true);
      expect(rounds.some((level) => level.compare?.isLengthTrap === false)).toBe(true);
    }
    expect(levels(8).every((level) => level.compare?.items.length === 3)).toBe(true);
  });

  it('repeats a round for the same seed', () => {
    expect(generateLevel(3, 6, 'band-9-12')).toEqual(generateLevel(3, 6, 'band-9-12'));
  });

  it.each([0, MAX_DECIMAL_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-9-12')).toThrow(
      `Decimals on the line has difficulty 1 to ${String(MAX_DECIMAL_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  });
});

describe('decimalDigits and walkTo', () => {
  it('writes digits cleanly and walks from nearer written mark', () => {
    expect(decimalDigits(47, 2)).toEqual({ whole: 0, digits: [4, 7] });
    expect(decimalDigits(325, 2)).toEqual({ whole: 3, digits: [2, 5] });
    for (const level of levels(1)) {
      const walk = walkTo(level);
      expect(walk.at(-1)?.value).toBe(level.answer);
      expect(walk[0]?.labeled).toBe(true);
    }
  });

  it('gives distinct question keys', () => {
    const level = generateLevel(5, 6, 'band-9-12');
    const key = definition.kind === 'rounds' ? definition.questionKey?.(level) : undefined;
    expect(key).toContain('compare');
  });
});

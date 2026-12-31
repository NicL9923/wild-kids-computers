import { describe, expect, it } from 'vitest';
import type { Band } from '../../../../core/bands.ts';
import { generateLevel, isLabeled, MAX_LINE_DIFFICULTY, TIERS, tierFor, type LineLevel } from './level.ts';

const SEEDS = Array.from({ length: 250 }, (_, index) => index * 104_729 + 3);

function problems(level: LineLevel, difficulty: number): string[] {
  const tier = tierFor(difficulty);
  const found: string[] = [];
  const first = level.marks[0]?.value ?? -999;
  if (level.marks.length !== tier.marks) found.push(`${String(level.marks.length)} marks`);
  if (first < tier.startMin || first > tier.startMax || Math.abs(first) % tier.step !== 0) {
    found.push(`starts at ${String(first)}`);
  }
  level.marks.forEach((mark, index) => {
    if (mark.index !== index || mark.value !== first + index * tier.step) found.push(`mark ${String(index)} is off`);
  });
  const last = level.marks.at(-1)?.value ?? 1001;
  if (last > 1000) found.push('the line passes 1000');
  const target = level.marks[level.target];
  if (target === undefined || level.target === 0 || level.target === level.marks.length - 1)
    found.push('the target is an end');
  if (target?.labeled !== false) found.push('the target shows its number');
  if (target?.value !== level.answer) found.push('the answer is not the target');
  if (level.mode !== tier.mode) found.push(`mode ${level.mode}`);
  if (level.thermometer !== (tier.thermometer === true)) found.push('thermometer flag mismatch');
  if (level.mode === 'missing') {
    if (level.marks.filter((mark) => !mark.labeled).length !== 1) found.push('more than one label is missing');
    if (level.choices.length !== tier.choices) found.push(`${String(level.choices.length)} choices`);
    if (level.choices.filter((choice) => choice === level.answer).length !== 1)
      found.push('the answer is not offered once');
    if (new Set(level.choices).size !== level.choices.length) found.push('a choice repeats');
    if (!level.thermometer && level.choices.some((choice) => choice < 0)) found.push('a choice is below 0');
  } else {
    if (level.choices.length !== 0) found.push('a place round offers numbers');
    if (level.marks.filter((mark) => mark.labeled).length < 2) found.push('too few labels to reason from');
  }
  return found;
}

describe('generateLevel', () => {
  it.each(Array.from({ length: MAX_LINE_DIFFICULTY }, (_, index) => index + 1))(
    'at difficulty %i gives a fair round for every seed',
    (difficulty) => {
      for (const seed of SEEDS) {
        expect(problems(generateLevel(seed, difficulty, 'band-9-12'), difficulty), `seed ${String(seed)}`).toEqual([]);
      }
    },
  );

  it.each<[Band, number, string, number, number, number]>([
    ['band-6-8', 1, 'missing', 1, 0, 5],
    ['band-6-8', 6, 'missing', 5, 0, 75],
    ['band-9-12', 4, 'place', 1, 10, 50],
    ['band-9-12', 8, 'place', 50, 0, 1000],
    ['band-9-12', 9, 'missing', 1, -5, 5],
    ['band-9-12', 10, 'place', 100, 0, 1000],
    ['band-9-12', 11, 'place', 2, -10, 10],
    ['band-9-12', 12, 'place', 5, -25, 25],
  ])('in %s at difficulty %i asks %s, counting by %i, from %i up to %i', (band, difficulty, mode, step, low, high) => {
    const levels = SEEDS.map((seed) => generateLevel(seed, difficulty, band));
    expect(Math.min(...levels.map((level) => level.marks[0]?.value ?? -999))).toBe(low);
    expect(Math.max(...levels.map((level) => level.marks.at(-1)?.value ?? -999))).toBe(high);
    for (const level of levels) {
      expect(level.mode).toBe(mode);
      expect(level.step).toBe(step);
      expect(problems(level, difficulty)).toEqual([]);
    }
  });

  it('includes negative answers and opposite-sign distractors on thermometer tiers', () => {
    const levels = SEEDS.map((seed) => generateLevel(seed, 9, 'band-9-12'));
    expect(levels.every((level) => level.thermometer)).toBe(true);
    expect(levels.some((level) => level.answer < 0)).toBe(true);
    expect(levels.some((level) => level.answer < 0 && level.choices.includes(-level.answer))).toBe(true);
  });

  it('reaches 1,000 on the upper positive lines', () => {
    expect(TIERS.map((tier) => tier.step)).toEqual([1, 1, 1, 1, 2, 5, 10, 50, 1, 100, 2, 5]);
    const l10 = generateLevel(7, 10, 'band-9-12');
    expect(l10.marks.at(-1)?.value).toBe(1000);
  });

  it.each([0, MAX_LINE_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-6-8')).toThrow(
      new RegExp(`difficulty 1 to ${String(MAX_LINE_DIFFICULTY)}, not`),
    );
  });
});

describe('isLabeled', () => {
  it.each([
    ['all', 4, 11, true],
    ['ends', 0, 11, true],
    ['ends', 10, 11, true],
    ['ends', 5, 11, false],
    ['ends-middle', 5, 11, true],
    ['ends-middle', 4, 11, false],
    ['ends-middle', 6, 11, false],
  ] as const)('with %s labels, mark %i of %i shows its number: %s', (labels, index, count, shown) => {
    expect(isLabeled(labels, index, count)).toBe(shown);
  });
});

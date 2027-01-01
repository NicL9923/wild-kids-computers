import { describe, expect, it } from 'vitest';
import { generateLevel, MAX_PERCENT_DIFFICULTY, type PercentLevel } from './level.ts';

const SEEDS = Array.from({ length: 200 }, (_, index) => index * 6_311 + 5);

function problems(level: PercentLevel): string[] {
  const found: string[] = [];
  if ((level.percent * level.whole) / 100 !== level.part) found.push('percent math mismatch');
  if (!Number.isInteger(level.part)) found.push('part is not an integer');
  const expected =
    level.mode === 'find-part' ? level.part : level.mode === 'find-percent' ? level.percent : level.whole;
  if (level.answer !== expected) found.push('answer mismatch');
  if (level.choices.filter((c) => c === level.answer).length !== 1) found.push('answer not offered once');
  if (new Set(level.choices).size !== level.choices.length) found.push('duplicate choice');
  if (level.mode === 'find-part' && level.choices.some((c) => c < 1 || c >= level.whole)) {
    found.push('part choice outside 1..whole-1');
  }
  if (level.mode === 'find-whole' && level.choices.some((c) => c <= level.part)) {
    found.push('whole choice not greater than part');
  }
  if (level.mode === 'find-percent' && level.choices.some((c) => c < 5 || c > 95 || c % 5 !== 0)) {
    found.push('percent choice outside 5..95 by 5s');
  }
  return found;
}

describe('generateLevel', () => {
  it.each(Array.from({ length: MAX_PERCENT_DIFFICULTY }, (_, index) => index + 1))(
    'produces exact double number line rounds with plausible distractors at difficulty %i',
    (difficulty) => {
      for (const seed of SEEDS) {
        expect(problems(generateLevel(seed, difficulty, 'band-9-12')), `seed ${String(seed)}`).toEqual([]);
      }
    },
  );

  it('progresses from 50% and quarters to multiples of 10%, finding percent, and finding the whole', () => {
    expect(SEEDS.every((seed) => generateLevel(seed, 1, 'band-9-12').percent === 50)).toBe(true);
    expect(generateLevel(1, 5, 'band-9-12').mode).toBe('find-percent');
    expect(generateLevel(1, 6, 'band-9-12').mode).toBe('find-whole');
  });

  it('is pure and rejects invalid difficulties', () => {
    expect(generateLevel(9, 4, 'band-9-12')).toEqual(generateLevel(9, 4, 'band-9-12'));
    expect(() => generateLevel(1, 0, 'band-9-12')).toThrow(/difficulty 1 to 7/);
    expect(() => generateLevel(1, MAX_PERCENT_DIFFICULTY + 1, 'band-9-12')).toThrow(/difficulty 1 to 7/);
  });
});

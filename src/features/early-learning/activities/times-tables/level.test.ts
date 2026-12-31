import { describe, expect, it } from 'vitest';
import type { Band } from '../../../../core/bands.ts';
import { generateLevel, MAX_TIMES_DIFFICULTY, mistakesFor, TIERS, tierFor, type TimesLevel } from './level.ts';

const SEEDS = Array.from({ length: 250 }, (_, index) => index * 104_729 + 3);

function problems(level: TimesLevel, difficulty: number): string[] {
  const tier = tierFor(difficulty);
  const found: string[] = [];
  if (!tier.rows.includes(level.rows) || !tier.columns.includes(level.columns))
    found.push('a factor is outside the tier');
  if (level.product !== level.rows * level.columns) found.push('product mismatch');
  const expectedAnswer =
    level.ask === 'product' ? level.product : level.ask === 'factor-left' ? level.rows : level.columns;
  if (level.answer !== expectedAnswer) found.push('answer mismatch');
  if (level.show !== tier.show) found.push('shows the wrong thing');
  if (level.choices.length !== tier.choices) found.push(`${String(level.choices.length)} choices`);
  if (level.choices.filter((choice) => choice === level.answer).length !== 1)
    found.push('the answer is not offered once');
  if (new Set(level.choices).size !== level.choices.length) found.push('a choice repeats');
  if (level.choices.some((choice, index) => index > 0 && choice < (level.choices[index - 1] ?? 0))) {
    found.push('the choices are not in order');
  }
  return found;
}

describe('generateLevel', () => {
  it.each(Array.from({ length: MAX_TIMES_DIFFICULTY }, (_, index) => index + 1))(
    'at difficulty %i gives a fair round for every seed',
    (difficulty) => {
      for (const seed of SEEDS) {
        expect(problems(generateLevel(seed, difficulty, 'band-9-12'), difficulty), `seed ${String(seed)}`).toEqual([]);
      }
    },
  );

  it.each<[Band, number, string]>([
    ['band-6-8', 1, 'array'],
    ['band-6-8', 5, 'fact'],
    ['band-9-12', 3, 'both'],
    ['band-9-12', 9, 'fact'],
    ['band-9-12', 11, 'fact'],
  ])('in %s at difficulty %i shows %s cleanly', (band, difficulty, show) => {
    for (const seed of SEEDS.slice(0, 60)) {
      const level = generateLevel(seed, difficulty, band);
      expect(level.show).toBe(show);
      expect(problems(level, difficulty)).toEqual([]);
    }
  });

  it('asks for both left and right missing factors at tier 9 and reaches 12x12 in past tiers', () => {
    const asks = new Set(SEEDS.map((seed) => generateLevel(seed, 9, 'band-9-12').ask));
    expect([...asks].toSorted()).toEqual(['factor-left', 'factor-right']);

    const pastProducts = SEEDS.map((seed) => generateLevel(seed, 10, 'band-9-12').product);
    expect(Math.max(...pastProducts)).toBe(144);
    expect(TIERS).toHaveLength(11);
  });

  it.each([0, MAX_TIMES_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-6-8')).toThrow(
      new RegExp(`difficulty 1 to ${String(MAX_TIMES_DIFFICULTY)}, not`),
    );
  });
});

describe('mistakesFor', () => {
  it('lists neighboring facts and the sum within bounds', () => {
    expect(mistakesFor(3, 4)).toEqual([8, 16, 9, 15, 7, 20]);
    expect(mistakesFor(10, 10)).toEqual([90, 90, 20]);
  });
});

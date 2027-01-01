import { describe, expect, it } from 'vitest';
import { generateLevel, MAX_SPLIT_DIFFICULTY, proportionalShares, type SplitRectLevel } from './level.ts';

const SEEDS = Array.from({ length: 200 }, (_, index) => index * 2_741 + 3);

function problems(level: SplitRectLevel): string[] {
  const found: string[] = [];
  if (level.mode === 'fraction') {
    if (level.answerNum !== level.aNum * level.bNum || level.answerDen !== level.aDen * level.bDen) {
      found.push('fraction product mismatch');
    }
    if (level.choices.length !== 4) found.push('fraction needs 4 choices');
    const matching = level.choices.filter((c) => Math.abs(c.num / c.den - level.answerNum / level.answerDen) < 1e-9);
    if (matching.length !== 1) found.push('fraction answer not offered exactly once');
    return found;
  }
  const sum = level.cells.reduce((acc, cell) => acc + cell.product, 0);
  if (sum !== level.rows * level.cols || sum !== level.answer) found.push('partial products do not sum to product');
  if (level.answer > 999) found.push('product exceeds 999');
  if (level.choices.filter((c) => c === level.answer).length !== 1) found.push('total answer not offered once');
  if (new Set(level.choices).size !== level.choices.length) found.push('duplicate total choices');
  const maxCell = Math.max(...level.cells.map((cell) => cell.product));
  if (level.choices.some((c) => c <= maxCell || c > 999)) found.push('total choice not larger than largest box');
  if (level.missingCellIndex !== null) {
    const cell = level.cells[level.missingCellIndex];
    if (cell === undefined) found.push('invalid missing cell');
    else if (level.partChoices.filter((c) => c === cell.product).length !== 1) {
      found.push('part answer not offered once');
    }
  }
  return found;
}

describe('generateLevel', () => {
  it.each(Array.from({ length: MAX_SPLIT_DIFFICULTY }, (_, index) => index + 1))(
    'produces solvable rounds at difficulty %i',
    (difficulty) => {
      for (const seed of SEEDS) {
        expect(problems(generateLevel(seed, difficulty, 'band-9-12')), `seed ${String(seed)}`).toEqual([]);
      }
    },
  );

  it('progresses from 1x2 to 2x2 whole rectangles and fraction area rectangles in past', () => {
    const l1 = generateLevel(1, 1, 'band-9-12');
    expect(l1.mode === 'whole' && l1.cells.length === 2 && l1.missingCellIndex === null).toBe(true);
    const l5 = generateLevel(1, 5, 'band-9-12');
    expect(l5.mode === 'whole' && l5.cells.length === 4 && l5.missingCellIndex !== null).toBe(true);
    const l7 = generateLevel(1, 7, 'band-9-12');
    expect(l7.mode).toBe('fraction');
  });

  it('sizes split sides in rough proportion with a readable minimum share', () => {
    const [big20, small2] = proportionalShares([20, 2]);
    const [big10, small8] = proportionalShares([10, 8]);
    expect(big20).toBeDefined();
    expect(small2).toBeDefined();
    expect(big10).toBeDefined();
    expect(small8).toBeDefined();
    expect((big20 ?? 0) + (small2 ?? 0)).toBeCloseTo(1, 5);
    expect(small2 ?? 0).toBeGreaterThanOrEqual(0.27);
    expect(big20 ?? 0).toBeGreaterThan((small2 ?? 0) * 1.8);
    expect(big20 ?? 0).toBeGreaterThan(big10 ?? 0);
    expect(big10 ?? 0).toBeGreaterThan(small8 ?? 0);
    expect(proportionalShares([7])).toEqual([1]);
  });

  it('is pure and rejects invalid difficulties', () => {
    expect(generateLevel(7, 4, 'band-9-12')).toEqual(generateLevel(7, 4, 'band-9-12'));
    expect(() => generateLevel(1, 0, 'band-9-12')).toThrow(/difficulty 1 to 7/);
    expect(() => generateLevel(1, MAX_SPLIT_DIFFICULTY + 1, 'band-9-12')).toThrow(/difficulty 1 to 7/);
  });
});

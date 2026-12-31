import { describe, expect, it } from 'vitest';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { evaluateBudget, generateLevel, type BudgetAllocations } from './level.ts';

const CONTENT = asContentBand('band-13-17');
const LOOK = asLookBand('band-13-17');

describe('a-month-of-money level generator', () => {
  it('generates solvable base monthly plans for levels 1 and 2 across 30 seeds', () => {
    for (const difficulty of [1, 2]) {
      for (let seed = 1; seed <= 30; seed += 1) {
        const level = generateLevel(seed, difficulty, CONTENT, LOOK);
        expect(level.surprise).toBeNull();
        expect(level.incomeCents % level.stepCents).toBe(0);
        expect(evaluateBudget(level, level.starting, false).ok).toBe(false);
        const leftover = level.incomeCents - level.totalNeedsCents - level.savingsGoalCents;
        expect(leftover).toBeGreaterThanOrEqual(level.stepCents * 4);
        const solved: BudgetAllocations = { savings: level.savingsGoalCents, dining: leftover, fun: 0, gear: 0 };
        expect(evaluateBudget(level, solved, false).ok).toBe(true);
      }
    }
  });

  it('generates solvable two-phase surprise-bill plans for levels 3 to 5 across 30 seeds', () => {
    for (const difficulty of [3, 4, 5]) {
      for (let seed = 1; seed <= 30; seed += 1) {
        const level = generateLevel(seed, difficulty, CONTENT, LOOK);
        expect(level.surprise).not.toBeNull();
        expect(evaluateBudget(level, level.starting, false).ok).toBe(false);
        const surpriseAmount = level.surprise?.amountCents ?? 0;
        const minSavings = level.surprise?.minSavingsAfterCents ?? 0;
        const leftover2 = level.incomeCents - level.totalNeedsCents - surpriseAmount - minSavings;
        expect(leftover2).toBeGreaterThanOrEqual(level.stepCents * 2);
        const solved2: BudgetAllocations = { savings: minSavings, dining: leftover2, fun: 0, gear: 0 };
        expect(evaluateBudget(level, solved2, true).ok).toBe(true);
      }
    }
  });

  it('scales savings protection and surprise bills across levels', () => {
    const l1 = generateLevel(5, 1, CONTENT, LOOK);
    const l3 = generateLevel(5, 3, CONTENT, LOOK);
    const l5 = generateLevel(5, 5, CONTENT, LOOK);

    expect(l1.surprise).toBeNull();
    expect(l3.surprise?.minSavingsAfterCents).toBe(5_000);
    expect(l5.surprise?.minSavingsAfterCents).toBe(10_000);
    expect(l5.surprise?.amountCents).toBe(15_000);
  });
});

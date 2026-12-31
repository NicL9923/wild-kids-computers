import { describe, expect, it } from 'vitest';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { evaluateBudget, generateLevel, type BudgetAllocations } from './level.ts';

const CONTENT = asContentBand('band-13-17');
const LOOK = asLookBand('band-13-17');

describe('a-month-of-money level generator', () => {
  it('generates solvable 4-week base plans where timing and totals both matter (levels 1-2)', () => {
    for (const difficulty of [1, 2]) {
      for (let seed = 1; seed <= 30; seed += 1) {
        const level = generateLevel(seed, difficulty, CONTENT, LOOK);
        expect(level.surprise).toBeNull();
        expect(level.paycheck1Cents + level.paycheck2Cents).toBe(level.incomeCents);
        expect(level.incomeCents % level.stepCents).toBe(0);
        expect(evaluateBudget(level, level.starting, false, level.startingSavingsWeek).ok).toBe(false);

        const leftover = level.incomeCents - level.totalNeedsCents - level.savingsGoalCents;
        expect(leftover).toBeGreaterThanOrEqual(level.stepCents * 4);

        // Moving savings to Week 3 (after Day 15 payday) and placing wants in Week 4 solves both timing and total.
        const solved: BudgetAllocations = { savings: level.savingsGoalCents, dining: 0, fun: leftover, gear: 0 };
        const result = evaluateBudget(level, solved, false, 3);
        expect(result.ok).toBe(true);
        expect(result.firstShortWeek).toBeNull();
        expect(result.weekBalances.every((b) => b >= 0)).toBe(true);

        // Scheduling the full savings goal in Week 2 before Payday 2 makes Week 2 dip negative.
        const badTiming = evaluateBudget(level, solved, false, 2);
        expect(badTiming.ok).toBe(false);
        expect(badTiming.reason).toBe('timing-short');
        expect(badTiming.firstShortWeek).toBe(2);
      }
    }
  });

  it('generates solvable two-phase surprise-bill plans for levels 3 to 5 across 30 seeds', () => {
    for (const difficulty of [3, 4, 5]) {
      for (let seed = 1; seed <= 30; seed += 1) {
        const level = generateLevel(seed, difficulty, CONTENT, LOOK);
        expect(level.surprise).not.toBeNull();
        expect(evaluateBudget(level, level.starting, false, level.startingSavingsWeek).ok).toBe(false);
        const surpriseAmount = level.surprise?.amountCents ?? 0;
        const minSavings = level.surprise?.minSavingsAfterCents ?? 0;
        const leftover2 = level.incomeCents - level.totalNeedsCents - surpriseAmount - minSavings;
        expect(leftover2).toBeGreaterThanOrEqual(level.stepCents * 2);
        const solved2: BudgetAllocations = { savings: minSavings, dining: 0, fun: leftover2, gear: 0 };
        const result = evaluateBudget(level, solved2, true, 3);
        expect(result.ok).toBe(true);
        expect(result.weekBalances.every((b) => b >= 0)).toBe(true);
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
    expect(l5.surprise?.week).toBe(2);
  });
});

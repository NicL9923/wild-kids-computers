import { describe, expect, it } from 'vitest';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { generateLevel } from './level.ts';

const CONTENT = asContentBand('band-13-17');
const LOOK = asLookBand('band-13-17');

describe('what-borrowing-costs level generator', () => {
  it('generates exact numeric borrowing questions for levels 1, 2, 3, and 5 across 30 seeds', () => {
    for (const difficulty of [1, 2, 3, 5]) {
      for (let seed = 1; seed <= 30; seed += 1) {
        const level = generateLevel(seed, difficulty, CONTENT, LOOK);
        expect(level.fullPlan.totalInterestCents).toBe(0);
        expect(level.minPlan.totalPaidCents).toBe(level.principalCents + level.minPlan.totalInterestCents);
        expect(level.loanPlan.totalPaidCents).toBe(level.principalCents + level.loanPlan.totalInterestCents);
        expect(level.minPlan.totalInterestCents).toBeGreaterThan(level.loanPlan.totalInterestCents);
        expect(level.amountAnswer).toBeGreaterThan(0);
        expect(level.amountChoices).toHaveLength(4);
        expect(new Set(level.amountChoices).size).toBe(4);
        expect(level.amountChoices.filter((c) => c === level.amountAnswer)).toHaveLength(1);
      }
    }
  });

  it('generates an unambiguous monthly-cap plan choice at level 4 across 30 seeds', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const level = generateLevel(seed, 4, CONTENT, LOOK);
      expect(level.ask).toBe('best-plan');
      expect(level.planAnswer).toBe('loan');
      expect(level.planChoices).toHaveLength(3);
      expect(new Set(level.planChoices).size).toBe(3);
      expect(level.monthlyCapCents).not.toBeNull();
      expect(level.loanPlan.firstMonthlyPaymentCents).toBeLessThanOrEqual(level.monthlyCapCents ?? 0);
      expect(level.fullPlan.firstMonthlyPaymentCents).toBeGreaterThan(level.monthlyCapCents ?? 0);
      expect(level.loanPlan.totalInterestCents).toBeLessThan(level.fixedCardPlan?.totalInterestCents ?? 0);
    }
  });

  it('progresses cleanly across levels 1 through 5', () => {
    expect(generateLevel(9, 1, CONTENT, LOOK).ask).toBe('interest-added');
    expect(generateLevel(9, 2, CONTENT, LOOK).ask).toBe('total-min');
    expect(generateLevel(9, 3, CONTENT, LOOK).ask).toBe('loan-savings');
    expect(generateLevel(9, 4, CONTENT, LOOK).ask).toBe('best-plan');
    expect(generateLevel(9, 5, CONTENT, LOOK).ask).toBe('fixed-savings');
  });
});

import { describe, expect, it } from 'vitest';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { generateLevel } from './level.ts';

const CONTENT = asContentBand('band-13-17');
const LOOK = asLookBand('band-13-17');

describe('what-insurance-does level generator', () => {
  it('matches risks to three distinct policy types at level 1', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const level = generateLevel(seed, 1, CONTENT, LOOK);
      expect(level.mode).toBe('match-type');
      expect(level.typeChoices).toHaveLength(3);
      expect(new Set(level.typeChoices).size).toBe(3);
      expect(level.typeChoices).toContain(level.policyType);
    }
  });

  it('computes exact deductible payouts at level 2 and zero-payout exclusions at level 3', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const l2 = generateLevel(seed, 2, CONTENT, LOOK);
      expect(l2.covered).toBe(true);
      expect(l2.amountAnswerCents).toBe(l2.lossCents - l2.deductibleCents);
      expect(new Set(l2.amountChoices).size).toBe(4);
      expect(l2.amountChoices).toContain(l2.amountAnswerCents);

      const l3 = generateLevel(seed, 3, CONTENT, LOOK);
      expect(l3.covered).toBe(false);
      expect(l3.amountAnswerCents).toBe(0);
      expect(new Set(l3.amountChoices).size).toBe(4);
      expect(l3.amountChoices).toContain(0);
    }
  });

  it('generates valid mixed claims at level 4 and unambiguous annual comparisons at level 5', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const l4 = generateLevel(seed, 4, CONTENT, LOOK);
      expect(l4.mode).toBe('claim-payout');
      expect(new Set(l4.amountChoices).size).toBe(4);
      expect(l4.amountChoices.filter((c) => c === l4.amountAnswerCents)).toHaveLength(1);

      const l5 = generateLevel(seed, 5, CONTENT, LOOK);
      expect(l5.mode).toBe('annual-compare');
      expect(l5.annualCompare).not.toBeNull();
      expect(l5.annualCompare?.planATotalYearCents).not.toBe(l5.annualCompare?.planBTotalYearCents);
      expect(l5.annualChoices).toHaveLength(3);
      expect(l5.annualChoices).toContain(l5.annualAnswer);
    }
  });

  it('lets each plan win some annual comparisons, so neither kind of plan looks always best', () => {
    const winners = new Set<string | null>();
    for (let seed = 1; seed <= 60; seed += 1) winners.add(generateLevel(seed, 5, CONTENT, LOOK).annualAnswer);
    expect(winners).toEqual(new Set(['plan-a', 'plan-b']));
  });
});

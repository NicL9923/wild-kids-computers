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

  it('computes exact deductible payouts at level 2 and mixes excluded and covered claims at level 3', () => {
    const l3Covered = new Set<boolean>();
    const l3Answers = new Set<number | null>();
    for (let seed = 1; seed <= 60; seed += 1) {
      const l2 = generateLevel(seed, 2, CONTENT, LOOK);
      expect(l2.covered).toBe(true);
      expect(l2.amountAnswerCents).toBe(l2.lossCents - l2.deductibleCents);
      expect(new Set(l2.amountChoices).size).toBe(4);
      expect(l2.amountChoices).toContain(l2.amountAnswerCents);

      const l3 = generateLevel(seed, 3, CONTENT, LOOK);
      const expected = l3.covered ? Math.max(0, l3.lossCents - l3.deductibleCents) : 0;
      expect(l3.amountAnswerCents).toBe(expected);
      expect(new Set(l3.amountChoices).size).toBe(4);
      expect(l3.amountChoices).toContain(expected);
      l3Covered.add(l3.covered);
      l3Answers.add(l3.amountAnswerCents);
    }
    expect(l3Covered).toEqual(new Set([true, false]));
    expect(l3Answers.size).toBeGreaterThanOrEqual(4);
  });

  it('generates valid mixed claims at level 4 and varied annual comparisons across policy types at level 5', () => {
    const l5Policies = new Set<string>();
    const l5HasClaim = new Set<boolean>();
    const l5Pairs = new Set<string>();
    for (let seed = 1; seed <= 60; seed += 1) {
      const l4 = generateLevel(seed, 4, CONTENT, LOOK);
      expect(l4.mode).toBe('claim-payout');
      const expectedL4 = l4.covered ? Math.max(0, l4.lossCents - l4.deductibleCents) : 0;
      expect(l4.amountAnswerCents).toBe(expectedL4);
      expect(new Set(l4.amountChoices).size).toBe(4);
      expect(l4.amountChoices.filter((c) => c === l4.amountAnswerCents)).toHaveLength(1);

      const l5 = generateLevel(seed, 5, CONTENT, LOOK);
      expect(l5.mode).toBe('annual-compare');
      expect(l5.annualCompare).not.toBeNull();
      const cmp = l5.annualCompare;
      if (cmp === null) throw new Error('Expected annualCompare');
      const expectedA =
        cmp.planAPremiumCents * 12 + (cmp.hasClaim ? Math.min(cmp.claimLossCents, cmp.planADeductibleCents) : 0);
      const expectedB =
        cmp.planBPremiumCents * 12 + (cmp.hasClaim ? Math.min(cmp.claimLossCents, cmp.planBDeductibleCents) : 0);
      expect(cmp.planATotalYearCents).toBe(expectedA);
      expect(cmp.planBTotalYearCents).toBe(expectedB);
      expect(cmp.planATotalYearCents).not.toBe(cmp.planBTotalYearCents);
      expect(l5.annualAnswer).toBe(expectedA < expectedB ? 'plan-a' : 'plan-b');
      expect(l5.annualChoices).toHaveLength(3);
      expect(l5.annualChoices).toContain(l5.annualAnswer);
      l5Policies.add(l5.policyType);
      l5HasClaim.add(cmp.hasClaim);
      l5Pairs.add(
        `${l5.policyType}:${String(cmp.hasClaim)}:${String(cmp.planATotalYearCents)}:${String(cmp.planBTotalYearCents)}`,
      );
    }
    expect(l5Policies).toEqual(new Set(['renters', 'auto', 'health']));
    expect(l5HasClaim).toEqual(new Set([true, false]));
    expect(l5Pairs.size).toBeGreaterThanOrEqual(12);
  });

  it('lets each plan win some annual comparisons, so neither kind of plan looks always best', () => {
    const winners = new Set<string | null>();
    for (let seed = 1; seed <= 60; seed += 1) winners.add(generateLevel(seed, 5, CONTENT, LOOK).annualAnswer);
    expect(winners).toEqual(new Set(['plan-a', 'plan-b']));
  });
});

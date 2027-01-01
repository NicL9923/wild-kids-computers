import { describe, expect, it } from 'vitest';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { generateLevel, type BorrowingLevel } from './level.ts';

const CONTENT = asContentBand('band-13-17');
const LOOK = asLookBand('band-13-17');

function expectedNumericAnswer(level: BorrowingLevel): number {
  switch (level.ask) {
    case 'interest-added':
      return level.minPlan.totalInterestCents;
    case 'total-min':
      return level.minPlan.totalPaidCents;
    case 'loan-savings':
      return level.minPlan.totalInterestCents - level.loanPlan.totalInterestCents;
    case 'fixed-savings':
      return level.minPlan.totalInterestCents - (level.fixedCardPlan?.totalInterestCents ?? 0);
    case 'best-plan':
      return -1;
  }
}

function expectedDistractors(level: BorrowingLevel): readonly number[] {
  switch (level.ask) {
    case 'interest-added':
      // Mistakes: total paid instead of interest, loan interest, or half the interest.
      return [
        level.minPlan.totalPaidCents,
        level.loanPlan.totalInterestCents,
        Math.round(level.minPlan.totalInterestCents / 2),
      ];
    case 'total-min':
      // Mistakes: purchase price only, interest only, or loan total paid.
      return [level.principalCents, level.minPlan.totalInterestCents, level.loanPlan.totalPaidCents];
    case 'loan-savings':
      // Mistakes: either plan's interest alone or adding both interests instead of subtracting.
      return [
        level.loanPlan.totalInterestCents,
        level.minPlan.totalInterestCents,
        level.minPlan.totalInterestCents + level.loanPlan.totalInterestCents,
      ];
    case 'fixed-savings': {
      // Mistakes: fixed-card interest, minimum interest, or loan savings (when distinct from fixed savings).
      const loanSavings = level.minPlan.totalInterestCents - level.loanPlan.totalInterestCents;
      const list = [level.fixedCardPlan?.totalInterestCents ?? -1, level.minPlan.totalInterestCents];
      return loanSavings === level.amountAnswer ? list : [...list, loanSavings];
    }
    case 'best-plan':
      return [];
  }
}

describe('what-borrowing-costs level generator', () => {
  it('returns the same level for the same seed and clamps difficulty to 1..5', () => {
    for (const difficulty of [1, 2, 3, 4, 5]) {
      expect(generateLevel(11, difficulty, CONTENT, LOOK)).toEqual(generateLevel(11, difficulty, CONTENT, LOOK));
    }
    expect(generateLevel(5, 0, CONTENT, LOOK).difficulty).toBe(1);
    expect(generateLevel(5, -3, CONTENT, LOOK).difficulty).toBe(1);
    expect(generateLevel(5, 1.4, CONTENT, LOOK).difficulty).toBe(1);
    expect(generateLevel(5, 1.6, CONTENT, LOOK).difficulty).toBe(2);
    expect(generateLevel(5, 6, CONTENT, LOOK).difficulty).toBe(5);
    expect(generateLevel(5, 42, CONTENT, LOOK).difficulty).toBe(5);
  });

  it('matches hand-verified whole-cent totals and distractors across levels 1 to 5 on a concrete purchase', () => {
    // Seed 1 picks an $800.00 purchase, 21% card APR, 12% 24-month installment loan.
    // Published rules: monthly rate = APR / 12, card minimum = max($25, interest + 1% principal).
    // Hand-verified schedule totals:
    //   Pay in full: $800.00 in 1 month, $0.00 interest.
    //   Card minimum: $25.00 first payment, 48 months, $383.16 interest, $1,183.16 total paid.
    //   Installment loan: $37.66/mo for 24 months, $103.81 interest, $903.81 total paid.
    //   Card at loan's $37.66/mo (L4 comparison): 27 months, $209.06 interest, $1,009.06 total paid.
    //   Card at higher fixed $75.00/mo (max($37.66, $25 + $50), L5): 12 months, $93.26 interest, $893.26 total paid.
    const l1 = generateLevel(1, 1, CONTENT, LOOK);
    expect(l1.principalCents).toBe(80_000);
    expect(l1.cardAprBps).toBe(2100);
    expect(l1.loanAprBps).toBe(1200);
    expect(l1.loanTermMonths).toBe(24);
    expect(l1.fullPlan).toEqual({
      principalCents: 80_000,
      annualRateBps: 2100,
      months: 1,
      firstMonthlyPaymentCents: 80_000,
      totalPaidCents: 80_000,
      totalInterestCents: 0,
    });
    expect(l1.minPlan).toEqual({
      principalCents: 80_000,
      annualRateBps: 2100,
      months: 48,
      firstMonthlyPaymentCents: 2_500,
      totalPaidCents: 118_316,
      totalInterestCents: 38_316,
    });
    expect(l1.loanPlan).toEqual({
      principalCents: 80_000,
      annualRateBps: 1200,
      months: 24,
      firstMonthlyPaymentCents: 3_766,
      totalPaidCents: 90_381,
      totalInterestCents: 10_381,
    });
    expect(l1.fixedCardPlan).toBeNull();
    expect(l1.monthlyCapCents).toBeNull();
    expect(l1.planAnswer).toBeNull();
    expect(l1.planChoices).toEqual([]);
    expect(l1.ask).toBe('interest-added');
    expect(l1.amountAnswer).toBe(38_316);
    expect([...l1.amountChoices].toSorted((a, b) => a - b)).toEqual([10_381, 19_158, 38_316, 118_316]);

    // L2: Total paid under card minimum ($800.00 + $383.16 = $1,183.16).
    const l2 = generateLevel(1, 2, CONTENT, LOOK);
    expect(l2.ask).toBe('total-min');
    expect(l2.fixedCardPlan).toBeNull();
    expect(l2.monthlyCapCents).toBeNull();
    expect(l2.amountAnswer).toBe(118_316);
    expect([...l2.amountChoices].toSorted((a, b) => a - b)).toEqual([38_316, 80_000, 90_381, 118_316]);

    // L3: Interest saved by loan over card minimum ($383.16 - $103.81 = $279.35).
    const l3 = generateLevel(1, 3, CONTENT, LOOK);
    expect(l3.ask).toBe('loan-savings');
    expect(l3.fixedCardPlan).toBeNull();
    expect(l3.monthlyCapCents).toBeNull();
    expect(l3.amountAnswer).toBe(27_935);
    expect([...l3.amountChoices].toSorted((a, b) => a - b)).toEqual([10_381, 27_935, 38_316, 48_697]);

    // L4: Pick best plan under monthly cap ($37.66 + $25.00 = $62.66).
    const l4 = generateLevel(1, 4, CONTENT, LOOK);
    expect(l4.ask).toBe('best-plan');
    expect(l4.planAnswer).toBe('loan');
    expect(l4.amountAnswer).toBeNull();
    expect(l4.amountChoices).toEqual([]);
    expect(l4.monthlyCapCents).toBe(6_266);
    expect(l4.fixedCardPlan).toEqual({
      principalCents: 80_000,
      annualRateBps: 2100,
      months: 27,
      firstMonthlyPaymentCents: 3_766,
      totalPaidCents: 100_906,
      totalInterestCents: 20_906,
    });
    expect([...l4.planChoices].toSorted()).toEqual(['full', 'loan', 'minimum']);

    // L5: Interest saved by higher fixed card payment ($383.16 - $93.26 = $289.90).
    const l5 = generateLevel(1, 5, CONTENT, LOOK);
    expect(l5.ask).toBe('fixed-savings');
    expect(l5.monthlyCapCents).toBeNull();
    expect(l5.planAnswer).toBeNull();
    expect(l5.planChoices).toEqual([]);
    expect(l5.fixedCardPlan).toEqual({
      principalCents: 80_000,
      annualRateBps: 2100,
      months: 12,
      firstMonthlyPaymentCents: 7_500,
      totalPaidCents: 89_326,
      totalInterestCents: 9_326,
    });
    expect(l5.amountAnswer).toBe(28_990);
    expect([...l5.amountChoices].toSorted((a, b) => a - b)).toEqual([9_326, 27_935, 28_990, 38_316]);
  });

  it('generates consistent numeric questions, realistic mistake distractors, and full parameter variety across levels 1, 2, 3, and 5', () => {
    const itemsSeen = new Set<string>();
    const principalsSeen = new Set<number>();
    const cardAprsSeen = new Set<number>();
    const loanAprsSeen = new Set<number>();
    const termsSeen = new Set<number>();
    const answerPositions = new Set<number>();
    const askByDifficulty = {
      1: 'interest-added',
      2: 'total-min',
      3: 'loan-savings',
      5: 'fixed-savings',
    } as const;

    for (const difficulty of [1, 2, 3, 5] as const) {
      for (let seed = 1; seed <= 60; seed += 1) {
        const level = generateLevel(seed, difficulty, CONTENT, LOOK);
        expect(level.difficulty).toBe(difficulty);
        expect(level.ask).toBe(askByDifficulty[difficulty]);
        expect(['laptop', 'bike', 'repair', 'tools']).toContain(level.item);
        expect([80_000, 100_000, 120_000, 150_000, 180_000]).toContain(level.principalCents);
        expect([1800, 2100, 2400]).toContain(level.cardAprBps);
        expect([900, 1050, 1200]).toContain(level.loanAprBps);
        expect([12, 18, 24]).toContain(level.loanTermMonths);

        itemsSeen.add(level.item);
        principalsSeen.add(level.principalCents);
        cardAprsSeen.add(level.cardAprBps);
        loanAprsSeen.add(level.loanAprBps);
        termsSeen.add(level.loanTermMonths);

        // Fundamental statement identities a learner checks on every card.
        expect(level.fullPlan.months).toBe(1);
        expect(level.fullPlan.totalInterestCents).toBe(0);
        expect(level.fullPlan.totalPaidCents).toBe(level.principalCents);
        expect(level.fullPlan.annualRateBps).toBe(level.cardAprBps);

        expect(level.minPlan.annualRateBps).toBe(level.cardAprBps);
        expect(level.minPlan.totalPaidCents).toBe(level.principalCents + level.minPlan.totalInterestCents);
        expect(level.loanPlan.annualRateBps).toBe(level.loanAprBps);
        expect(level.loanPlan.months).toBe(level.loanTermMonths);
        expect(level.loanPlan.totalPaidCents).toBe(level.principalCents + level.loanPlan.totalInterestCents);
        expect(level.minPlan.totalInterestCents).toBeGreaterThan(level.loanPlan.totalInterestCents);

        expect(level.monthlyCapCents).toBeNull();
        expect(level.planAnswer).toBeNull();
        expect(level.planChoices).toEqual([]);
        expect(level.fixedCardPlan !== null).toBe(difficulty === 5);

        expect(level.amountAnswer).toBe(expectedNumericAnswer(level));
        expect(level.amountAnswer).toBeGreaterThan(0);
        expect(level.amountChoices).toHaveLength(4);
        expect(new Set(level.amountChoices).size).toBe(4);
        for (const distractor of expectedDistractors(level)) {
          expect(level.amountChoices).toContain(distractor);
        }
        for (const c of level.amountChoices) {
          expect(c, `choice must be non-negative on seed ${String(seed)}`).toBeGreaterThanOrEqual(0);
        }
        expect(level.amountChoices.filter((c) => c === level.amountAnswer)).toHaveLength(1);
        answerPositions.add(level.amountChoices.indexOf(level.amountAnswer ?? -1));
      }
    }

    expect(itemsSeen).toEqual(new Set(['laptop', 'bike', 'repair', 'tools']));
    expect(principalsSeen).toEqual(new Set([80_000, 100_000, 120_000, 150_000, 180_000]));
    expect(cardAprsSeen).toEqual(new Set([1800, 2100, 2400]));
    expect(loanAprsSeen).toEqual(new Set([900, 1050, 1200]));
    expect(termsSeen).toEqual(new Set([12, 18, 24]));
    expect(answerPositions).toEqual(new Set([0, 1, 2, 3]));
  });

  it('sets the L5 fixed card payment to the larger of the loan payment or minimum plus $50 and cuts interest and months', () => {
    let loanPaymentWonMax = false;
    let minPlus50WonMax = false;

    for (let seed = 1; seed <= 60; seed += 1) {
      const level = generateLevel(seed, 5, CONTENT, LOOK);
      expect(level.fixedCardPlan).not.toBeNull();
      const fixed = level.fixedCardPlan;
      if (fixed === null) throw new Error('Expected fixedCardPlan at level 5');

      const minPlus50 = level.minPlan.firstMonthlyPaymentCents + 5_000;
      const expectedPayment = Math.max(level.loanPlan.firstMonthlyPaymentCents, minPlus50);
      expect(fixed.annualRateBps).toBe(level.cardAprBps);
      expect(fixed.firstMonthlyPaymentCents).toBe(expectedPayment);
      expect(fixed.totalPaidCents).toBe(level.principalCents + fixed.totalInterestCents);
      expect(fixed.months).toBeLessThan(level.minPlan.months);
      expect(fixed.totalInterestCents).toBeLessThan(level.minPlan.totalInterestCents);

      if (level.loanPlan.firstMonthlyPaymentCents > minPlus50) {
        loanPaymentWonMax = true;
      } else {
        minPlus50WonMax = true;
      }
    }

    expect(loanPaymentWonMax).toBe(true);
    expect(minPlus50WonMax).toBe(true);
  });

  it('makes the installment loan uniquely best under the monthly payment cap at level 4 across 60 seeds', () => {
    const ordersSeen = new Set<string>();

    for (let seed = 1; seed <= 60; seed += 1) {
      const level = generateLevel(seed, 4, CONTENT, LOOK);
      expect(level.difficulty).toBe(4);
      expect(level.ask).toBe('best-plan');
      expect(level.planAnswer).toBe('loan');
      expect(level.amountAnswer).toBeNull();
      expect(level.amountChoices).toEqual([]);
      expect(level.planChoices).toHaveLength(3);
      expect([...level.planChoices].toSorted()).toEqual(['full', 'loan', 'minimum']);
      ordersSeen.add(level.planChoices.join(','));

      expect(level.monthlyCapCents).toBe(level.loanPlan.firstMonthlyPaymentCents + 2_500);
      const cap = level.monthlyCapCents ?? 0;
      // Both loan and minimum fit the monthly cap, while pay-in-full exceeds it.
      expect(level.loanPlan.firstMonthlyPaymentCents).toBeLessThanOrEqual(cap);
      expect(level.minPlan.firstMonthlyPaymentCents).toBeLessThanOrEqual(cap);
      expect(level.fullPlan.firstMonthlyPaymentCents).toBeGreaterThan(cap);
      // Loan beats minimum and even beats paying the high-APR card at the loan's monthly payment.
      expect(level.loanPlan.totalInterestCents).toBeLessThan(level.minPlan.totalInterestCents);
      expect(level.fixedCardPlan).not.toBeNull();
      expect(level.fixedCardPlan?.firstMonthlyPaymentCents).toBe(level.loanPlan.firstMonthlyPaymentCents);
      expect(level.loanPlan.totalInterestCents).toBeLessThan(level.fixedCardPlan?.totalInterestCents ?? 0);
    }

    expect(ordersSeen.size).toBeGreaterThanOrEqual(4);
  });
});

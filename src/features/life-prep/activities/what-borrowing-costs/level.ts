import { createRandom } from '../../../../core/activityKit/random.ts';
import type { ContentBand, LookBand } from '../../../../core/bands.ts';
import { buildAmountChoices } from '../../shared/distractors.ts';
import {
  simulateCreditCardFixedPayment,
  simulateCreditCardMinimum,
  simulateInstallmentLoan,
  simulatePayInFull,
  type BorrowingSummary,
} from '../../town/cedarCreek.ts';

export type PurchaseItemId = 'laptop' | 'bike' | 'repair' | 'tools';
export type BorrowingAsk = 'interest-added' | 'total-min' | 'loan-savings' | 'best-plan' | 'fixed-savings';
export type PlanChoiceId = 'full' | 'minimum' | 'loan' | 'fixed-card';

export interface BorrowingLevel {
  readonly difficulty: number;
  readonly item: PurchaseItemId;
  readonly principalCents: number;
  readonly cardAprBps: number;
  readonly loanAprBps: number;
  readonly loanTermMonths: number;
  readonly fullPlan: BorrowingSummary;
  readonly minPlan: BorrowingSummary;
  readonly loanPlan: BorrowingSummary;
  readonly fixedCardPlan: BorrowingSummary | null;
  readonly monthlyCapCents: number | null;
  readonly ask: BorrowingAsk;
  readonly amountAnswer: number | null;
  readonly amountChoices: readonly number[];
  readonly planAnswer: PlanChoiceId | null;
  readonly planChoices: readonly PlanChoiceId[];
}

const ITEMS: readonly PurchaseItemId[] = ['laptop', 'bike', 'repair', 'tools'];

/**
 * Generates a pure Cedar Creek borrowing comparison level using exact whole-cent simulation.
 * - L1: Pay in full vs card minimum — total interest added by minimum payments.
 * - L2: Total paid under card minimum vs purchase price.
 * - L3: Interest saved by choosing a lower-APR installment loan over card minimums.
 * - L4: Pick the plan that fits a stated monthly payment cap with the lowest total interest.
 * - L5 (past): Compare minimum vs a higher fixed monthly card payment and compute exact interest saved.
 */
export function generateLevel(
  seed: number,
  difficulty: number,
  _contentBand?: ContentBand,
  _lookBand?: LookBand,
): BorrowingLevel {
  const rng = createRandom(seed);
  const level = Math.max(1, Math.min(5, Math.round(difficulty)));
  const item = rng.pick(ITEMS);

  const principalCents = rng.pick([80_000, 100_000, 120_000, 150_000, 180_000]);
  const cardAprBps = rng.pick([1800, 2100, 2400]);
  const loanAprBps = rng.pick([900, 1050, 1200]);
  const loanTermMonths = rng.pick([12, 18, 24]);

  const fullPlan = simulatePayInFull(principalCents, cardAprBps);
  const minPlan = simulateCreditCardMinimum({ principalCents, annualRateBps: cardAprBps });
  const loanPlan = simulateInstallmentLoan({ principalCents, annualRateBps: loanAprBps, termMonths: loanTermMonths });

  const fixedPayment =
    level === 4
      ? loanPlan.firstMonthlyPaymentCents
      : Math.max(loanPlan.firstMonthlyPaymentCents, minPlan.firstMonthlyPaymentCents + 5_000);
  const fixedCardPlan =
    level >= 4
      ? simulateCreditCardFixedPayment({
          principalCents,
          annualRateBps: cardAprBps,
          monthlyPaymentCents: fixedPayment,
        })
      : null;

  if (level === 4) {
    // Monthly cap allows the loan and minimum (not paying full in 1 month).
    // Loan has strictly lower APR than card, so loanPlan has the lowest interest among plans under cap.
    const monthlyCapCents = loanPlan.firstMonthlyPaymentCents + 2_500;
    const planChoices = rng.shuffle<PlanChoiceId>(['full', 'minimum', 'loan']);
    return {
      difficulty: level,
      item,
      principalCents,
      cardAprBps,
      loanAprBps,
      loanTermMonths,
      fullPlan,
      minPlan,
      loanPlan,
      fixedCardPlan,
      monthlyCapCents,
      ask: 'best-plan',
      amountAnswer: null,
      amountChoices: [],
      planAnswer: 'loan',
      planChoices,
    };
  }

  const ask: BorrowingAsk =
    level === 1 ? 'interest-added' : level === 2 ? 'total-min' : level === 3 ? 'loan-savings' : 'fixed-savings';

  const amountAnswer =
    ask === 'interest-added'
      ? minPlan.totalInterestCents
      : ask === 'total-min'
        ? minPlan.totalPaidCents
        : ask === 'loan-savings'
          ? minPlan.totalInterestCents - loanPlan.totalInterestCents
          : minPlan.totalInterestCents - (fixedCardPlan?.totalInterestCents ?? 0);

  const candidates =
    ask === 'interest-added'
      ? [
          minPlan.totalPaidCents,
          loanPlan.totalInterestCents,
          Math.round(minPlan.totalInterestCents / 2),
          minPlan.totalInterestCents + 15_000,
        ]
      : ask === 'total-min'
        ? [principalCents, minPlan.totalInterestCents, loanPlan.totalPaidCents, minPlan.totalPaidCents + 20_000]
        : ask === 'loan-savings'
          ? [
              loanPlan.totalInterestCents,
              minPlan.totalInterestCents,
              minPlan.totalInterestCents + loanPlan.totalInterestCents,
              Math.max(5_000, amountAnswer - 12_000),
            ]
          : [
              fixedCardPlan?.totalInterestCents ?? 10_000,
              minPlan.totalInterestCents,
              minPlan.totalInterestCents - loanPlan.totalInterestCents,
              amountAnswer + 10_000,
            ];

  const amountChoices = buildAmountChoices({
    rng,
    answer: amountAnswer,
    candidates,
    fallbackStepCents: 7_500,
    count: 4,
  });

  return {
    difficulty: level,
    item,
    principalCents,
    cardAprBps,
    loanAprBps,
    loanTermMonths,
    fullPlan,
    minPlan,
    loanPlan,
    fixedCardPlan,
    monthlyCapCents: null,
    ask,
    amountAnswer,
    amountChoices,
    planAnswer: null,
    planChoices: [],
  };
}

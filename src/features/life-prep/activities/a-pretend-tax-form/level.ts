import { createRandom } from '../../../../core/activityKit/random.ts';
import type { ContentBand, LookBand } from '../../../../core/bands.ts';
import { buildAmountChoices } from '../../shared/distractors.ts';
import {
  computePretendTax,
  PRETEND_EMPLOYERS,
  PRETEND_PEOPLE,
  PRETEND_TAX_RULES,
  type PretendEmployer,
  type PretendPerson,
  type PretendTaxReturn,
} from '../../town/cedarCreek.ts';

interface WageSlip {
  readonly employer: PretendEmployer;
  readonly wagesCents: number;
  readonly withheldCents: number;
}

export interface OutcomeChoice {
  readonly id: string;
  readonly kind: 'refund' | 'owe';
  readonly amountCents: number;
}

export interface TaxFormLevel {
  readonly difficulty: number;
  readonly person: PretendPerson;
  readonly slips: readonly WageSlip[];
  readonly step1Mode: 'taxable-income' | 'combine-wages';
  readonly step1AnswerCents: number;
  readonly step1Choices: readonly number[];
  readonly taxReturn: PretendTaxReturn;
  readonly step2AnswerId: string;
  readonly step2Choices: readonly OutcomeChoice[];
}

function outcomeId(kind: 'refund' | 'owe', amountCents: number): string {
  return `${kind}-${String(amountCents)}`;
}

/**
 * Generates a pure Cedar Creek pretend tax form level.
 * - L1: One wage slip, single 10% bracket, refund (overpaid withholding).
 * - L2: One wage slip, single 10% bracket, either refund or balance owed.
 * - L3: One wage slip crossing into the 15% bracket (marginal brackets apply only to excess).
 * - L4: Two wage slips (combine Box 1 + Box 2), 10% or 15% bracket.
 * - L5 (past): Two wage slips crossing into the 15% bracket, refund or balance owed.
 */
export function generateLevel(
  seed: number,
  difficulty: number,
  _contentBand?: ContentBand,
  _lookBand?: LookBand,
): TaxFormLevel {
  const rng = createRandom(seed);
  const level = Math.max(1, Math.min(5, Math.round(difficulty)));
  const person = rng.pick(PRETEND_PEOPLE);
  const employers = rng.sample(PRETEND_EMPLOYERS, 2);
  const firstEmployer = employers[0] ?? PRETEND_EMPLOYERS[0];
  const secondEmployer = employers[1] ?? PRETEND_EMPLOYERS[1];

  const twoJobs = level >= 4;
  const secondBracket = level === 3 || level === 5;

  // Pick gross wages in clean $1,000 multiples so mental and scratch math stay clear and exact.
  const grossWagesCents = secondBracket
    ? rng.pick([3_000_000, 3_200_000, 3_400_000, 3_600_000, 3_800_000])
    : rng.pick([1_800_000, 2_000_000, 2_200_000, 2_400_000, 2_500_000]);

  const preview = computePretendTax(grossWagesCents, 0);
  const deltaCents = rng.pick([15_000, 20_000, 25_000, 30_000, 35_000]);
  const isRefund = level === 1 ? true : rng.pick([true, false]);
  const totalWithheldCents = isRefund
    ? preview.taxOwedCents + deltaCents
    : Math.max(10_000, preview.taxOwedCents - deltaCents);

  const slips: WageSlip[] = twoJobs
    ? (() => {
        const splitWages = Math.round((grossWagesCents * 0.6) / 100_000) * 100_000;
        const splitWithheld = Math.round((totalWithheldCents * 0.6) / 5_000) * 5_000;
        return [
          { employer: firstEmployer, wagesCents: splitWages, withheldCents: splitWithheld },
          {
            employer: secondEmployer,
            wagesCents: grossWagesCents - splitWages,
            withheldCents: totalWithheldCents - splitWithheld,
          },
        ];
      })()
    : [{ employer: firstEmployer, wagesCents: grossWagesCents, withheldCents: totalWithheldCents }];

  const taxReturn = computePretendTax(grossWagesCents, totalWithheldCents);
  const step1Mode = twoJobs ? 'combine-wages' : 'taxable-income';
  const step1AnswerCents = twoJobs ? grossWagesCents : taxReturn.taxableIncomeCents;

  const step1Candidates = twoJobs
    ? [
        slips[0]?.wagesCents ?? grossWagesCents,
        taxReturn.taxableIncomeCents,
        grossWagesCents + 200_000,
        grossWagesCents - 100_000,
      ]
    : [
        grossWagesCents,
        PRETEND_TAX_RULES.standardDeductionCents,
        taxReturn.taxableIncomeCents + 200_000,
        Math.max(100_000, taxReturn.taxableIncomeCents - 200_000),
      ];

  const step1Choices = buildAmountChoices({
    rng,
    answer: step1AnswerCents,
    candidates: step1Candidates,
    fallbackStepCents: 100_000,
    count: 4,
  });

  const actualKind: 'refund' | 'owe' = taxReturn.outcome === 'owe' ? 'owe' : 'refund';
  const oppositeKind: 'refund' | 'owe' = actualKind === 'refund' ? 'owe' : 'refund';
  const actualDiff = Math.abs(taxReturn.refundOrBalanceCents);
  const altDiff = actualDiff + rng.pick([10_000, 15_000]);

  const rawStep2: OutcomeChoice[] = [
    { id: outcomeId(actualKind, actualDiff), kind: actualKind, amountCents: actualDiff },
    { id: outcomeId(oppositeKind, actualDiff), kind: oppositeKind, amountCents: actualDiff },
    { id: outcomeId(actualKind, altDiff), kind: actualKind, amountCents: altDiff },
    { id: outcomeId(oppositeKind, altDiff), kind: oppositeKind, amountCents: altDiff },
  ];

  return {
    difficulty: level,
    person,
    slips,
    step1Mode,
    step1AnswerCents,
    step1Choices,
    taxReturn,
    step2AnswerId: outcomeId(actualKind, actualDiff),
    step2Choices: rng.shuffle(rawStep2),
  };
}

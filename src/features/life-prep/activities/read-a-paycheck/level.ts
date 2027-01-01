import { createRandom } from '../../../../core/activityKit/random.ts';
import type { ContentBand, LookBand } from '../../../../core/bands.ts';
import { buildAmountChoices } from '../../shared/distractors.ts';
import {
  addUpStub,
  computePaycheck,
  HOURLY_WAGES_CENTS,
  PRETEND_EMPLOYERS,
  PRETEND_PEOPLE,
  type PaycheckBreakdown,
  type PretendEmployer,
  type PretendPerson,
} from '../../town/cedarCreek.ts';

export type PaycheckAsk = 'gross' | 'net' | 'deductions' | 'overtime' | 'slip';
type SlipLineId = 'regular' | 'overtime' | 'deductions' | 'net';

interface PrintedStub {
  readonly regularHours: number;
  readonly overtimeHours: number;
  readonly hourlyRateCents: number;
  readonly overtimeRateCents: number;
  readonly regularPayCents: number;
  readonly overtimePayCents: number;
  readonly grossPayCents: number;
  readonly federalTaxCents: number;
  readonly stateTaxCents: number;
  readonly socialSecurityCents: number;
  readonly medicareCents: number;
  readonly healthBenefitCents: number;
  readonly totalDeductionsCents: number;
  readonly netPayCents: number;
}

export interface PaycheckLevel {
  readonly difficulty: number;
  readonly person: PretendPerson;
  readonly employer: PretendEmployer;
  readonly payPeriod: string;
  readonly ask: PaycheckAsk;
  readonly actual: PaycheckBreakdown;
  readonly printed: PrintedStub;
  /** For numeric questions (`ask !== 'slip'`), whole-cent answer and choices. */
  readonly amountAnswer: number | null;
  readonly amountChoices: readonly number[];
  /** For slip-spotting questions (`ask === 'slip'`), the line id that does not add up. */
  readonly slipLine: SlipLineId | null;
  readonly slipChoices: readonly SlipLineId[];
}

const PAY_PERIODS = ['May 1 - May 14', 'June 2 - June 15', 'July 7 - July 20', 'Sept 1 - Sept 14', 'Oct 6 - Oct 19'];

/**
 * Generates a pure Cedar Creek pay stub level.
 * - Level 1: Read gross or net pay on a regular pay stub (no overtime).
 * - Level 2: Verify total deductions or net pay (gross minus deductions).
 * - Level 3: Overtime pay stub (1.5x over 40 hours); ask for overtime pay, gross, or net.
 * - Level 4: Spot one arithmetic slip on a pay stub (regular, deductions, or net).
 * - Level 5 (past): Overtime + health plan stub with a subtle arithmetic slip on one of four lines.
 */
export function generateLevel(
  seed: number,
  difficulty: number,
  _contentBand?: ContentBand,
  _lookBand?: LookBand,
): PaycheckLevel {
  const rng = createRandom(seed);
  const level = Math.max(1, Math.min(5, Math.round(difficulty)));
  const person = rng.pick(PRETEND_PEOPLE);
  const employer = rng.pick(PRETEND_EMPLOYERS);
  const payPeriod = rng.pick(PAY_PERIODS);

  const hourlyRateCents = rng.pick(HOURLY_WAGES_CENTS);
  const hasOvertime = level === 3 || level === 5;
  const regularHours = hasOvertime ? 40 : rng.pick([20, 24, 30, 32, 36, 40]);
  const overtimeHours = hasOvertime ? rng.pick([4, 6, 8, 10]) : 0;
  const healthBenefitCents = level >= 4 ? rng.pick([2_500, 3_500, 4_500]) : 0;

  const actual = computePaycheck({
    regularHours,
    overtimeHours,
    hourlyRateCents,
    healthBenefitCents,
  });

  if (level >= 4) {
    const possibleSlips: readonly SlipLineId[] = hasOvertime
      ? ['regular', 'overtime', 'deductions', 'net']
      : ['regular', 'deductions', 'net'];
    const slipLine = rng.pick(possibleSlips);
    const deltaSign = rng.pick([-1, 1]);
    // Gross and every tax follow the printed pay lines, and net follows the printed deductions, so
    // the slip is the only line on the stub that does not add up.
    const regularPayCents =
      slipLine === 'regular' ? actual.regularPayCents + deltaSign * hourlyRateCents * 2 : actual.regularPayCents;
    const overtimePayCents = slipLine === 'overtime' ? overtimeHours * hourlyRateCents : actual.overtimePayCents;
    const added = addUpStub({ regularPayCents, overtimePayCents, healthBenefitCents });
    const totalDeductionsCents =
      slipLine === 'deductions' ? added.totalDeductionsCents + deltaSign * 2_500 : added.totalDeductionsCents;
    const netPayCents = added.grossPayCents - totalDeductionsCents + (slipLine === 'net' ? deltaSign * 4_000 : 0);
    const printed: PrintedStub = {
      ...actual,
      ...added,
      regularPayCents,
      overtimePayCents,
      totalDeductionsCents,
      netPayCents,
    };
    const slipChoices = rng.shuffle([...possibleSlips]);
    return {
      difficulty: level,
      person,
      employer,
      payPeriod,
      ask: 'slip',
      actual,
      printed,
      amountAnswer: null,
      amountChoices: [],
      slipLine,
      slipChoices,
    };
  }

  const askOptions: readonly PaycheckAsk[] =
    level === 1 ? ['gross', 'net'] : level === 2 ? ['deductions', 'net'] : ['overtime', 'gross', 'net'];
  const ask = rng.pick(askOptions);

  const amountAnswer =
    ask === 'gross'
      ? actual.grossPayCents
      : ask === 'net'
        ? actual.netPayCents
        : ask === 'deductions'
          ? actual.totalDeductionsCents
          : actual.overtimePayCents;

  const candidates =
    ask === 'gross'
      ? [
          actual.netPayCents,
          actual.regularPayCents,
          actual.grossPayCents + actual.totalDeductionsCents,
          actual.grossPayCents - hourlyRateCents * 2,
        ]
      : ask === 'net'
        ? [
            actual.grossPayCents,
            actual.grossPayCents - actual.federalTaxCents,
            actual.grossPayCents + actual.totalDeductionsCents,
            actual.netPayCents + actual.stateTaxCents,
          ]
        : ask === 'deductions'
          ? [
              actual.federalTaxCents + actual.stateTaxCents,
              actual.totalDeductionsCents - actual.medicareCents,
              actual.netPayCents,
              actual.totalDeductionsCents + actual.stateTaxCents,
            ]
          : [
              overtimeHours * hourlyRateCents,
              actual.overtimePayCents + hourlyRateCents,
              actual.regularPayCents,
              actual.grossPayCents,
            ];

  const amountChoices = buildAmountChoices({
    rng,
    answer: amountAnswer,
    candidates,
    fallbackStepCents: 1_500,
    count: 4,
  });

  return {
    difficulty: level,
    person,
    employer,
    payPeriod,
    ask,
    actual,
    printed: actual,
    amountAnswer,
    amountChoices,
    slipLine: null,
    slipChoices: [],
  };
}

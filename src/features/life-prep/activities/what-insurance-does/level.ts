import { createRandom } from '../../../../core/activityKit/random.ts';
import type { ContentBand, LookBand } from '../../../../core/bands.ts';
import { buildAmountChoices } from '../../shared/distractors.ts';
import { computeInsuranceClaim } from '../../town/cedarCreek.ts';

type PolicyTypeId = 'renters' | 'auto' | 'health';
type ClaimScenarioId =
  | 'claim-renters-theft'
  | 'claim-renters-flood'
  | 'claim-auto-crash'
  | 'claim-auto-wear'
  | 'claim-health-er'
  | 'claim-health-cosmetic';

interface PolicyCompare {
  readonly planAPremiumCents: number;
  readonly planADeductibleCents: number;
  readonly planBPremiumCents: number;
  readonly planBDeductibleCents: number;
  readonly claimLossCents: number;
  readonly planATotalYearCents: number;
  readonly planBTotalYearCents: number;
}

export interface InsuranceLevel {
  readonly difficulty: number;
  readonly mode: 'match-type' | 'claim-payout' | 'annual-compare';
  readonly policyType: PolicyTypeId;
  readonly monthlyPremiumCents: number;
  readonly deductibleCents: number;
  readonly limitCents: number;
  readonly scenarioId: ClaimScenarioId | null;
  readonly lossCents: number;
  readonly covered: boolean;
  readonly typeChoices: readonly PolicyTypeId[];
  readonly amountAnswerCents: number | null;
  readonly amountChoices: readonly number[];
  readonly annualCompare: PolicyCompare | null;
  readonly annualAnswer: 'plan-a' | 'plan-b' | null;
  readonly annualChoices: readonly ('plan-a' | 'plan-b' | 'same')[];
}

const POLICIES: readonly PolicyTypeId[] = ['renters', 'auto', 'health'];

/**
 * Generates a pure Cedar Creek insurance level.
 * - L1: Match a real-world risk to renters, auto, or health insurance.
 * - L2: Covered claim above deductible -> work out what the insurer pays (loss minus deductible).
 * - L3: Excluded peril (flood on renters, worn brakes on auto, cosmetic on health) -> insurer pays $0.
 * - L4: Mix of covered claims (including below-deductible) and excluded claims.
 * - L5 (past): Compare two plans over 12 months with one covered claim (12 * premium + deductible).
 */
export function generateLevel(
  seed: number,
  difficulty: number,
  _contentBand?: ContentBand,
  _lookBand?: LookBand,
): InsuranceLevel {
  const rng = createRandom(seed);
  const level = Math.max(1, Math.min(5, Math.round(difficulty)));
  const policyType = rng.pick(POLICIES);

  const monthlyPremiumCents =
    policyType === 'renters'
      ? rng.pick([1_800, 2_200])
      : policyType === 'auto'
        ? rng.pick([11_500, 13_500])
        : rng.pick([18_000, 22_000]);
  const deductibleCents = policyType === 'renters' ? 50_000 : policyType === 'auto' ? 75_000 : 100_000;
  const limitCents = policyType === 'renters' ? 1_500_000 : policyType === 'auto' ? 2_500_000 : 5_000_000;

  if (level === 1) {
    return {
      difficulty: level,
      mode: 'match-type',
      policyType,
      monthlyPremiumCents,
      deductibleCents,
      limitCents,
      scenarioId: null,
      lossCents: 0,
      covered: true,
      typeChoices: rng.shuffle([...POLICIES]),
      amountAnswerCents: null,
      amountChoices: [],
      annualCompare: null,
      annualAnswer: null,
      annualChoices: [],
    };
  }

  if (level === 5) {
    const planAPremiumCents = rng.pick([13_000, 14_000]);
    const planADeductibleCents = 25_000;
    const planBPremiumCents = planAPremiumCents - rng.pick([2_000, 3_500, 5_000, 7_000]);
    const planBDeductibleCents = rng.pick([75_000, 100_000]);
    const claimLossCents = 180_000;
    const planATotalYearCents = planAPremiumCents * 12 + planADeductibleCents;
    let planBTotalYearCents = planBPremiumCents * 12 + planBDeductibleCents;
    let adjustedBDed = planBDeductibleCents;
    if (planATotalYearCents === planBTotalYearCents) {
      adjustedBDed += 10_000;
      planBTotalYearCents = planBPremiumCents * 12 + adjustedBDed;
    }
    const annualAnswer: 'plan-a' | 'plan-b' = planATotalYearCents < planBTotalYearCents ? 'plan-a' : 'plan-b';
    return {
      difficulty: level,
      mode: 'annual-compare',
      policyType: 'auto',
      monthlyPremiumCents: planAPremiumCents,
      deductibleCents: planADeductibleCents,
      limitCents: 2_500_000,
      scenarioId: 'claim-auto-crash',
      lossCents: claimLossCents,
      covered: true,
      typeChoices: [],
      amountAnswerCents: null,
      amountChoices: [],
      annualCompare: {
        planAPremiumCents,
        planADeductibleCents,
        planBPremiumCents,
        planBDeductibleCents: adjustedBDed,
        claimLossCents,
        planATotalYearCents,
        planBTotalYearCents,
      },
      annualAnswer,
      annualChoices: rng.shuffle<'plan-a' | 'plan-b' | 'same'>(['plan-a', 'plan-b', 'same']),
    };
  }

  const excluded = level === 3 ? true : level === 4 ? rng.pick([true, false]) : false;
  const scenarioId: ClaimScenarioId =
    policyType === 'renters'
      ? excluded
        ? 'claim-renters-flood'
        : 'claim-renters-theft'
      : policyType === 'auto'
        ? excluded
          ? 'claim-auto-wear'
          : 'claim-auto-crash'
        : excluded
          ? 'claim-health-cosmetic'
          : 'claim-health-er';

  const belowDeductible = level === 4 && !excluded && rng.pick([true, false]);
  const lossCents = belowDeductible
    ? deductibleCents - 15_000
    : deductibleCents + rng.pick([70_000, 110_000, 160_000, 210_000]);

  const outcome = computeInsuranceClaim({
    lossCents,
    deductibleCents,
    limitCents,
    covered: !excluded,
  });

  const amountChoices = buildAmountChoices({
    rng,
    answer: outcome.insurerPaysCents,
    candidates: [lossCents, Math.max(0, lossCents - deductibleCents), deductibleCents, 0, lossCents + deductibleCents],
    fallbackStepCents: 25_000,
    count: 4,
  });

  return {
    difficulty: level,
    mode: 'claim-payout',
    policyType,
    monthlyPremiumCents,
    deductibleCents,
    limitCents,
    scenarioId,
    lossCents,
    covered: !excluded,
    typeChoices: [],
    amountAnswerCents: outcome.insurerPaysCents,
    amountChoices,
    annualCompare: null,
    annualAnswer: null,
    annualChoices: [],
  };
}

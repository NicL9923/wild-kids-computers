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
  readonly hasClaim: boolean;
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
 * - L3: Mix of excluded perils ($0) and covered claims above deductible across renters, auto, and health.
 * - L4: Mix of excluded perils, below-deductible covered claims ($0), and covered claims with varied deductibles.
 * - L5 (past): Compare two plans over 12 months across renters, auto, and health (with one covered claim or zero claims).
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
      ? rng.pick([1_800, 2_200, 2_600])
      : policyType === 'auto'
        ? rng.pick([11_500, 13_500, 15_000])
        : rng.pick([18_000, 22_000, 25_000]);
  const deductibleCents =
    level >= 4
      ? policyType === 'renters'
        ? rng.pick([25_000, 50_000])
        : policyType === 'auto'
          ? rng.pick([50_000, 75_000, 100_000])
          : rng.pick([50_000, 100_000, 150_000])
      : policyType === 'renters'
        ? 50_000
        : policyType === 'auto'
          ? 75_000
          : 100_000;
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
    const hasClaim = rng.pick([true, true, false]);
    const spec =
      policyType === 'renters'
        ? {
            scenarioId: 'claim-renters-theft' as const,
            planAPremiumCents: rng.pick([2_200, 2_500, 2_800]),
            planADeductibleCents: rng.pick([25_000, 30_000]),
            premiumDiffCents: rng.pick([300, 500, 800, 1_100]),
            planBDeductibleCents: rng.pick([60_000, 85_000, 100_000]),
            claimLossCents: rng.pick([120_000, 150_000, 180_000, 210_000]),
            limitCents: 1_500_000,
          }
        : policyType === 'auto'
          ? {
              scenarioId: 'claim-auto-crash' as const,
              planAPremiumCents: rng.pick([12_500, 13_500, 14_500, 15_500]),
              planADeductibleCents: rng.pick([25_000, 50_000]),
              premiumDiffCents: rng.pick([2_000, 3_500, 5_000, 6_500]),
              planBDeductibleCents: rng.pick([75_000, 100_000, 125_000]),
              claimLossCents: rng.pick([180_000, 220_000, 260_000, 310_000]),
              limitCents: 2_500_000,
            }
          : {
              scenarioId: 'claim-health-er' as const,
              planAPremiumCents: rng.pick([21_000, 23_000, 25_000]),
              planADeductibleCents: rng.pick([50_000, 75_000]),
              premiumDiffCents: rng.pick([3_000, 5_000, 7_500, 9_500]),
              planBDeductibleCents: rng.pick([125_000, 150_000, 200_000]),
              claimLossCents: rng.pick([220_000, 260_000, 320_000, 380_000]),
              limitCents: 5_000_000,
            };

    const planAPremiumCents = spec.planAPremiumCents;
    const planADeductibleCents = spec.planADeductibleCents;
    const planBPremiumCents = planAPremiumCents - spec.premiumDiffCents;
    let adjustedBDed = spec.planBDeductibleCents;
    const claimLossCents = hasClaim ? spec.claimLossCents : 0;
    const planATotalYearCents =
      planAPremiumCents * 12 + (hasClaim ? Math.min(claimLossCents, planADeductibleCents) : 0);
    let planBTotalYearCents = planBPremiumCents * 12 + (hasClaim ? Math.min(claimLossCents, adjustedBDed) : 0);
    if (planATotalYearCents === planBTotalYearCents) {
      adjustedBDed += 10_000;
      planBTotalYearCents = planBPremiumCents * 12 + (hasClaim ? Math.min(claimLossCents, adjustedBDed) : 0);
    }
    const annualAnswer: 'plan-a' | 'plan-b' = planATotalYearCents < planBTotalYearCents ? 'plan-a' : 'plan-b';
    return {
      difficulty: level,
      mode: 'annual-compare',
      policyType,
      monthlyPremiumCents: planAPremiumCents,
      deductibleCents: planADeductibleCents,
      limitCents: spec.limitCents,
      scenarioId: hasClaim ? spec.scenarioId : null,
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
        hasClaim,
        claimLossCents,
        planATotalYearCents,
        planBTotalYearCents,
      },
      annualAnswer,
      annualChoices: rng.shuffle<'plan-a' | 'plan-b' | 'same'>(['plan-a', 'plan-b', 'same']),
    };
  }

  const claimKind: 'covered-above' | 'excluded' | 'below-deductible' =
    level === 2
      ? 'covered-above'
      : level === 3
        ? rng.pick(['excluded', 'covered-above'])
        : rng.pick(['excluded', 'below-deductible', 'covered-above']);

  const excluded = claimKind === 'excluded';
  const belowDeductible = claimKind === 'below-deductible';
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

  const lossCents = belowDeductible
    ? deductibleCents - rng.pick([10_000, 15_000, 20_000])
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

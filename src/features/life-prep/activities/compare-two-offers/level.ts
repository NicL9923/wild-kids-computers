import { createRandom } from '../../../../core/activityKit/random.ts';
import type { ContentBand, LookBand } from '../../../../core/bands.ts';
import { buildAmountChoices } from '../../shared/distractors.ts';
import { PRETEND_EMPLOYERS, type PretendEmployer } from '../../town/cedarCreek.ts';

type OfferSchedule = 'fixed' | 'evenings';
export type OfferAsk = 'net-a' | 'compare-net' | 'compare-health' | 'effective-rate' | 'schedule-fit';

export interface JobOffer {
  readonly id: 'A' | 'B';
  readonly employer: PretendEmployer;
  readonly hourlyRateCents: number;
  readonly hoursPerWeek: number;
  readonly monthlyGrossCents: number;
  readonly healthBenefitCents: number;
  readonly commuteCostCents: number;
  readonly commuteHoursPerWeek: number;
  readonly schedule: OfferSchedule;
  /** 4-week gross + health benefit - commute cost. */
  readonly totalMonthlyValueCents: number;
  /** Monthly net (gross - commute) divided by 4-week committed hours (work + commute). */
  readonly effectiveHourlyCents: number;
}

export interface OfferDeltaChoice {
  readonly id: string;
  readonly winner: 'A' | 'B';
  readonly diffCents: number;
}

export interface OffersLevel {
  readonly difficulty: number;
  readonly offerA: JobOffer;
  readonly offerB: JobOffer;
  readonly ask: OfferAsk;
  readonly amountAnswer: number | null;
  readonly amountChoices: readonly number[];
  readonly deltaAnswerId: string | null;
  readonly deltaChoices: readonly OfferDeltaChoice[];
  readonly keyAnswer: string | null;
  readonly keyChoices: readonly string[];
}

function buildOffer(params: {
  readonly id: 'A' | 'B';
  readonly employer: PretendEmployer;
  readonly hourlyRateCents: number;
  readonly hoursPerWeek: number;
  readonly healthBenefitCents: number;
  readonly commuteCostCents: number;
  readonly commuteHoursPerWeek: number;
  readonly schedule: OfferSchedule;
}): JobOffer {
  const monthlyGrossCents = params.hourlyRateCents * params.hoursPerWeek * 4;
  const totalMonthlyValueCents = monthlyGrossCents + params.healthBenefitCents - params.commuteCostCents;
  const committedMonthlyHours = (params.hoursPerWeek + params.commuteHoursPerWeek) * 4;
  const effectiveHourlyCents = Math.round((monthlyGrossCents - params.commuteCostCents) / committedMonthlyHours);
  return {
    ...params,
    monthlyGrossCents,
    totalMonthlyValueCents,
    effectiveHourlyCents,
  };
}

/**
 * Generates a pure two-offer job comparison level in Cedar Creek.
 * - L1: Compute Offer A's 4-week pay minus commute cost.
 * - L2: Compare net monthly pay (gross - commute) between Offer A and Offer B; pick winner and exact gap.
 * - L3: Include employer monthly health benefits; pick winner and exact gap in total monthly value.
 * - L4: Compare effective hourly pay including commute hours (work + commute).
 * - L5 (past): Schedule constraint (fixed daytime shifts) + solid total monthly value.
 */
export function generateLevel(
  seed: number,
  difficulty: number,
  _contentBand?: ContentBand,
  _lookBand?: LookBand,
): OffersLevel {
  const rng = createRandom(seed);
  const level = Math.max(1, Math.min(5, Math.round(difficulty)));
  const pair = rng.sample(PRETEND_EMPLOYERS, 2);
  const empA = pair[0] ?? PRETEND_EMPLOYERS[0];
  const empB = pair[1] ?? PRETEND_EMPLOYERS[1];

  const swap = rng.pick([false, true]);
  const hours = rng.pick([25, 30, 35]);

  if (level === 1) {
    const offerA = buildOffer({
      id: 'A',
      employer: empA,
      hourlyRateCents: rng.pick([1_600, 1_800, 2_000]),
      hoursPerWeek: hours,
      healthBenefitCents: 0,
      commuteCostCents: rng.pick([6_000, 8_000, 10_000]),
      commuteHoursPerWeek: 2,
      schedule: 'fixed',
    });
    const offerB = buildOffer({
      id: 'B',
      employer: empB,
      hourlyRateCents: offerA.hourlyRateCents + 100,
      hoursPerWeek: hours,
      healthBenefitCents: 0,
      commuteCostCents: offerA.commuteCostCents + 14_000,
      commuteHoursPerWeek: 5,
      schedule: 'fixed',
    });
    const answer = offerA.monthlyGrossCents - offerA.commuteCostCents;
    const amountChoices = buildAmountChoices({
      rng,
      answer,
      candidates: [
        offerA.monthlyGrossCents,
        offerA.monthlyGrossCents + offerA.commuteCostCents,
        offerB.monthlyGrossCents - offerB.commuteCostCents,
        answer - 5_000,
      ],
      fallbackStepCents: 6_000,
      count: 4,
    });
    return {
      difficulty: level,
      offerA,
      offerB,
      ask: 'net-a',
      amountAnswer: answer,
      amountChoices,
      deltaAnswerId: null,
      deltaChoices: [],
      keyAnswer: null,
      keyChoices: [],
    };
  }

  if (level === 2 || level === 3) {
    const baseRate = rng.pick([1_600, 1_700, 1_800]);
    const closer = buildOffer({
      id: swap ? 'B' : 'A',
      employer: swap ? empB : empA,
      hourlyRateCents: baseRate,
      hoursPerWeek: hours,
      healthBenefitCents: level === 3 ? rng.pick([18_000, 22_000]) : 0,
      commuteCostCents: 5_000,
      commuteHoursPerWeek: 2,
      schedule: 'fixed',
    });
    const farther = buildOffer({
      id: swap ? 'A' : 'B',
      employer: swap ? empA : empB,
      hourlyRateCents: baseRate + 100,
      hoursPerWeek: hours,
      healthBenefitCents: level === 3 ? 0 : 0,
      commuteCostCents: level === 3 ? 12_000 : 20_000,
      commuteHoursPerWeek: 6,
      schedule: 'fixed',
    });
    const offerA = closer.id === 'A' ? closer : farther;
    const offerB = closer.id === 'B' ? closer : farther;
    const winner: 'A' | 'B' = offerA.totalMonthlyValueCents >= offerB.totalMonthlyValueCents ? 'A' : 'B';
    const loser: 'A' | 'B' = winner === 'A' ? 'B' : 'A';
    const diffCents = Math.abs(offerA.totalMonthlyValueCents - offerB.totalMonthlyValueCents);
    const altDiff = diffCents + rng.pick([6_000, 8_000, 10_000]);

    const rawDeltas: OfferDeltaChoice[] = [
      { id: `${winner}-${String(diffCents)}`, winner, diffCents },
      { id: `${loser}-${String(diffCents)}`, winner: loser, diffCents },
      { id: `${winner}-${String(altDiff)}`, winner, diffCents: altDiff },
      { id: `${loser}-${String(altDiff)}`, winner: loser, diffCents: altDiff },
    ];
    return {
      difficulty: level,
      offerA,
      offerB,
      ask: level === 2 ? 'compare-net' : 'compare-health',
      amountAnswer: null,
      amountChoices: [],
      deltaAnswerId: `${winner}-${String(diffCents)}`,
      deltaChoices: rng.shuffle(rawDeltas),
      keyAnswer: null,
      keyChoices: [],
    };
  }

  if (level === 4) {
    // Nearby lower-wage job beats distant higher-wage job on effective hourly rate when commute hours count.
    const nearby = buildOffer({
      id: swap ? 'B' : 'A',
      employer: swap ? empB : empA,
      hourlyRateCents: 1_800,
      hoursPerWeek: 25,
      healthBenefitCents: 0,
      commuteCostCents: 4_000,
      commuteHoursPerWeek: 2,
      schedule: 'fixed',
    });
    const distant = buildOffer({
      id: swap ? 'A' : 'B',
      employer: swap ? empA : empB,
      hourlyRateCents: 2_000,
      hoursPerWeek: 25,
      healthBenefitCents: 0,
      commuteCostCents: 18_000,
      commuteHoursPerWeek: 10,
      schedule: 'fixed',
    });
    const offerA = nearby.id === 'A' ? nearby : distant;
    const offerB = nearby.id === 'B' ? nearby : distant;
    const answer = offerA.effectiveHourlyCents > offerB.effectiveHourlyCents ? 'offer-a-rate' : 'offer-b-rate';
    return {
      difficulty: level,
      offerA,
      offerB,
      ask: 'effective-rate',
      amountAnswer: null,
      amountChoices: [],
      deltaAnswerId: null,
      deltaChoices: [],
      keyAnswer: answer,
      keyChoices: rng.shuffle(['offer-a-rate', 'offer-b-rate', 'equal-rate']),
    };
  }

  // Level 5 (past): Schedule fit + total value trade-off.
  const fits = buildOffer({
    id: swap ? 'B' : 'A',
    employer: swap ? empB : empA,
    hourlyRateCents: 1_750,
    hoursPerWeek: 24,
    healthBenefitCents: 15_000,
    commuteCostCents: 5_000,
    commuteHoursPerWeek: 2,
    schedule: 'fixed',
  });
  const conflicts = buildOffer({
    id: swap ? 'A' : 'B',
    employer: swap ? empA : empB,
    hourlyRateCents: 1_900,
    hoursPerWeek: 24,
    healthBenefitCents: 0,
    commuteCostCents: 14_000,
    commuteHoursPerWeek: 6,
    schedule: 'evenings',
  });
  const offerA = fits.id === 'A' ? fits : conflicts;
  const offerB = fits.id === 'B' ? fits : conflicts;
  const answer = fits.id === 'A' ? 'offer-a-fixed' : 'offer-b-fixed';
  return {
    difficulty: level,
    offerA,
    offerB,
    ask: 'schedule-fit',
    amountAnswer: null,
    amountChoices: [],
    deltaAnswerId: null,
    deltaChoices: [],
    keyAnswer: answer,
    keyChoices: rng.shuffle(['offer-a-fixed', 'offer-b-fixed', 'neither-fits']),
  };
}

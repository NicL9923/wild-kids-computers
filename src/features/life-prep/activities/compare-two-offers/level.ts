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
    // Compare effective hourly rate across varied wages, hours, commute costs, and commute times.
    // Either the nearby lower-wage job or the farther higher-wage job can earn more per committed hour.
    const l4Hours = rng.pick([20, 24, 25, 30, 35]);
    const nearbyWins = rng.pick([true, false]);
    const nearbyRate = nearbyWins ? rng.pick([1_600, 1_750, 1_800, 1_900]) : rng.pick([1_500, 1_600, 1_700]);
    const nearbyCommuteCost = nearbyWins ? rng.pick([3_000, 4_000, 5_000]) : rng.pick([4_000, 5_000, 6_000]);
    const nearbyCommuteHours = nearbyWins ? rng.pick([1, 2, 3]) : rng.pick([2, 3]);
    const nearby = buildOffer({
      id: swap ? 'B' : 'A',
      employer: swap ? empB : empA,
      hourlyRateCents: nearbyRate,
      hoursPerWeek: l4Hours,
      healthBenefitCents: 0,
      commuteCostCents: nearbyCommuteCost,
      commuteHoursPerWeek: nearbyCommuteHours,
      schedule: 'fixed',
    });

    let distantRate = nearbyWins ? nearbyRate + rng.pick([150, 200, 250]) : nearbyRate + rng.pick([400, 500, 600]);
    const distantCommuteCost = nearbyWins ? rng.pick([16_000, 18_000, 22_000]) : rng.pick([10_000, 12_000, 14_000]);
    let distantCommuteHours = nearbyWins ? rng.pick([8, 10, 12]) : rng.pick([4, 5, 6]);
    let distant = buildOffer({
      id: swap ? 'A' : 'B',
      employer: swap ? empA : empB,
      hourlyRateCents: distantRate,
      hoursPerWeek: l4Hours,
      healthBenefitCents: 0,
      commuteCostCents: distantCommuteCost,
      commuteHoursPerWeek: distantCommuteHours,
      schedule: 'fixed',
    });
    if (nearbyWins && nearby.effectiveHourlyCents - distant.effectiveHourlyCents < 50) {
      distantCommuteHours += 4;
      distant = buildOffer({
        id: distant.id,
        employer: distant.employer,
        hourlyRateCents: distantRate,
        hoursPerWeek: l4Hours,
        healthBenefitCents: 0,
        commuteCostCents: distantCommuteCost + 4_000,
        commuteHoursPerWeek: distantCommuteHours,
        schedule: 'fixed',
      });
    } else if (!nearbyWins && distant.effectiveHourlyCents - nearby.effectiveHourlyCents < 50) {
      distantRate += 150;
      distant = buildOffer({
        id: distant.id,
        employer: distant.employer,
        hourlyRateCents: distantRate,
        hoursPerWeek: l4Hours,
        healthBenefitCents: 0,
        commuteCostCents: distantCommuteCost,
        commuteHoursPerWeek: distantCommuteHours,
        schedule: 'fixed',
      });
    }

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

  // Level 5 (past): Schedule fit + total monthly value trade-off across three realistic cases.
  const l5Hours = rng.pick([20, 24, 25, 28, 30]);
  const caseKind = rng.pick(['one-fits', 'both-fit', 'neither-fits'] as const);
  const baseRate = rng.pick([1_600, 1_700, 1_750, 1_800, 1_900]);

  if (caseKind === 'neither-fits') {
    const first = buildOffer({
      id: swap ? 'B' : 'A',
      employer: swap ? empB : empA,
      hourlyRateCents: baseRate,
      hoursPerWeek: l5Hours,
      healthBenefitCents: rng.pick([10_000, 15_000, 20_000]),
      commuteCostCents: rng.pick([5_000, 7_000, 9_000]),
      commuteHoursPerWeek: rng.pick([2, 3]),
      schedule: 'evenings',
    });
    const second = buildOffer({
      id: swap ? 'A' : 'B',
      employer: swap ? empA : empB,
      hourlyRateCents: baseRate + rng.pick([100, 200]),
      hoursPerWeek: l5Hours,
      healthBenefitCents: rng.pick([0, 10_000]),
      commuteCostCents: rng.pick([10_000, 14_000, 16_000]),
      commuteHoursPerWeek: rng.pick([5, 6, 7]),
      schedule: 'evenings',
    });
    const offerA = first.id === 'A' ? first : second;
    const offerB = first.id === 'B' ? first : second;
    return {
      difficulty: level,
      offerA,
      offerB,
      ask: 'schedule-fit',
      amountAnswer: null,
      amountChoices: [],
      deltaAnswerId: null,
      deltaChoices: [],
      keyAnswer: 'neither-fits',
      keyChoices: rng.shuffle(['offer-a-fixed', 'offer-b-fixed', 'neither-fits']),
    };
  }

  if (caseKind === 'both-fit') {
    const withBenefit = buildOffer({
      id: swap ? 'B' : 'A',
      employer: swap ? empB : empA,
      hourlyRateCents: baseRate,
      hoursPerWeek: l5Hours,
      healthBenefitCents: rng.pick([15_000, 20_000, 25_000]),
      commuteCostCents: rng.pick([4_000, 6_000, 8_000]),
      commuteHoursPerWeek: rng.pick([2, 3]),
      schedule: 'fixed',
    });
    let higherWage = buildOffer({
      id: swap ? 'A' : 'B',
      employer: swap ? empA : empB,
      hourlyRateCents: baseRate + rng.pick([100, 200, 300]),
      hoursPerWeek: l5Hours,
      healthBenefitCents: rng.pick([0, 5_000]),
      commuteCostCents: rng.pick([10_000, 14_000, 18_000]),
      commuteHoursPerWeek: rng.pick([4, 5, 6]),
      schedule: 'fixed',
    });
    if (Math.abs(withBenefit.totalMonthlyValueCents - higherWage.totalMonthlyValueCents) < 5_000) {
      const nudgeCommute = withBenefit.totalMonthlyValueCents >= higherWage.totalMonthlyValueCents ? 10_000 : -6_000;
      higherWage = buildOffer({
        id: higherWage.id,
        employer: higherWage.employer,
        hourlyRateCents: higherWage.hourlyRateCents,
        hoursPerWeek: l5Hours,
        healthBenefitCents: higherWage.healthBenefitCents,
        commuteCostCents: Math.max(2_000, higherWage.commuteCostCents + nudgeCommute),
        commuteHoursPerWeek: higherWage.commuteHoursPerWeek,
        schedule: 'fixed',
      });
    }
    const offerA = withBenefit.id === 'A' ? withBenefit : higherWage;
    const offerB = withBenefit.id === 'B' ? withBenefit : higherWage;
    const answer = offerA.totalMonthlyValueCents > offerB.totalMonthlyValueCents ? 'offer-a-fixed' : 'offer-b-fixed';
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

  const fits = buildOffer({
    id: swap ? 'B' : 'A',
    employer: swap ? empB : empA,
    hourlyRateCents: baseRate,
    hoursPerWeek: l5Hours,
    healthBenefitCents: rng.pick([10_000, 15_000, 20_000]),
    commuteCostCents: rng.pick([4_000, 5_000, 7_000]),
    commuteHoursPerWeek: rng.pick([2, 3]),
    schedule: 'fixed',
  });
  const conflicts = buildOffer({
    id: swap ? 'A' : 'B',
    employer: swap ? empA : empB,
    hourlyRateCents: baseRate + rng.pick([150, 200, 250]),
    hoursPerWeek: l5Hours,
    healthBenefitCents: rng.pick([0, 10_000]),
    commuteCostCents: rng.pick([10_000, 14_000, 16_000]),
    commuteHoursPerWeek: rng.pick([5, 6, 7]),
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

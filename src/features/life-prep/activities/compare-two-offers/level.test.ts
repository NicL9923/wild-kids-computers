import { describe, expect, it } from 'vitest';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { generateLevel, type JobOffer } from './level.ts';

const CONTENT = asContentBand('band-13-17');
const LOOK = asLookBand('band-13-17');

function assertOfferMath(offer: JobOffer, expectedId: 'A' | 'B', context: string): void {
  expect(offer.id, `${context} offer id`).toBe(expectedId);
  expect(offer.hourlyRateCents, `${context} hourly rate`).toBeGreaterThan(0);
  expect(offer.hoursPerWeek, `${context} hours/wk`).toBeGreaterThan(0);
  expect(offer.commuteCostCents, `${context} commute cost`).toBeGreaterThanOrEqual(2_000);
  expect(offer.commuteHoursPerWeek, `${context} commute hours`).toBeGreaterThan(0);
  expect(['fixed', 'evenings'], `${context} schedule`).toContain(offer.schedule);

  const expectedGross = offer.hourlyRateCents * offer.hoursPerWeek * 4;
  expect(offer.monthlyGrossCents, `${context} 4-week gross`).toBe(expectedGross);
  expect(offer.totalMonthlyValueCents, `${context} total monthly value`).toBe(
    expectedGross + offer.healthBenefitCents - offer.commuteCostCents,
  );
  const expectedEffective = Math.round(
    (expectedGross - offer.commuteCostCents) / ((offer.hoursPerWeek + offer.commuteHoursPerWeek) * 4),
  );
  expect(offer.effectiveHourlyCents, `${context} effective hourly rate`).toBe(expectedEffective);
}

describe('compare-two-offers level generator', () => {
  it('computes exact hand-worked totals, gaps, effective rates, and schedule winners', () => {
    // L1 seed 1 (35 hrs/wk): Offer A $18/hr * 35 * 4 = $2,520 gross - $80 commute = $2,440.
    // Offer B ($19/hr * 35 * 4 - $220) also equals $2,440, so the 4th distractor ($2,440 - $50 = $2,390) fills in.
    const l1Tie = generateLevel(1, 1, CONTENT, LOOK);
    expect(l1Tie.ask).toBe('net-a');
    expect(l1Tie.offerA.monthlyGrossCents).toBe(252_000);
    expect(l1Tie.offerA.commuteCostCents).toBe(8_000);
    expect(l1Tie.amountAnswer).toBe(244_000);
    expect([...l1Tie.amountChoices].toSorted((a, b) => a - b)).toEqual([239_000, 244_000, 252_000, 260_000]);

    // L1 seed 2 (25 hrs/wk): Offer A $20/hr * 25 * 4 = $2,000 - $60 = $1,940; Offer B $21 * 25 * 4 - $200 = $1,900.
    // Distractors: Offer B net ($1,900), forgot commute ($2,000), added commute ($2,060).
    const l1Diff = generateLevel(2, 1, CONTENT, LOOK);
    expect(l1Diff.amountAnswer).toBe(194_000);
    expect([...l1Diff.amountChoices].toSorted((a, b) => a - b)).toEqual([190_000, 194_000, 200_000, 206_000]);

    // L2 seed 1 (compare-net): Offer A $17 * 35 * 4 - $50 = $2,330; Offer B $18 * 35 * 4 - $200 = $2,320 -> A by $10.
    const l2 = generateLevel(1, 2, CONTENT, LOOK);
    expect(l2.ask).toBe('compare-net');
    expect(l2.offerA.totalMonthlyValueCents).toBe(233_000);
    expect(l2.offerB.totalMonthlyValueCents).toBe(232_000);
    expect(l2.deltaAnswerId).toBe('A-1000');

    // L3 seed 1 (compare-health): Offer A $2,380 + $180 health - $50 = $2,510; Offer B $2,520 - $120 = $2,400 -> A by $110.
    const l3 = generateLevel(1, 3, CONTENT, LOOK);
    expect(l3.ask).toBe('compare-health');
    expect(l3.offerA.totalMonthlyValueCents).toBe(251_000);
    expect(l3.offerB.totalMonthlyValueCents).toBe(240_000);
    expect(l3.deltaAnswerId).toBe('A-11000');

    // L4 seed 1 (effective-rate):
    // Offer A: ($1,600 - $40) / ((25 + 1) * 4 = 104 hrs) = $15.00/hr (1,500 cents/hr)
    // Offer B: ($1,750 - $180) / ((25 + 8) * 4 = 132 hrs) = $11.89/hr (1,189 cents/hr) -> Offer A wins per committed hour.
    const l4 = generateLevel(1, 4, CONTENT, LOOK);
    expect(l4.ask).toBe('effective-rate');
    expect(l4.offerA.effectiveHourlyCents).toBe(1_500);
    expect(l4.offerB.effectiveHourlyCents).toBe(1_189);
    expect(l4.keyAnswer).toBe('offer-a-rate');

    // L4 seed 186 exercises the nearbyWins separation nudge so the gap stays >= $0.50/hr:
    // Offer B (nearby): ($2,520 - $50) / (38 * 4 = 152 hrs) = $16.25/hr (1,625)
    // Offer A (distant, nudged +4 hrs commute and +$40 commute cost): ($2,870 - $200) / (47 * 4 = 188 hrs) = $14.20/hr (1,420)
    const l4Nudged = generateLevel(186, 4, CONTENT, LOOK);
    assertOfferMath(l4Nudged.offerA, 'A', 'L4 seed 186 A');
    assertOfferMath(l4Nudged.offerB, 'B', 'L4 seed 186 B');
    expect(l4Nudged.offerA.commuteHoursPerWeek).toBe(12);
    expect(l4Nudged.offerA.commuteCostCents).toBe(20_000);
    expect(l4Nudged.offerA.effectiveHourlyCents).toBe(1_420);
    expect(l4Nudged.offerB.effectiveHourlyCents).toBe(1_625);
    expect(l4Nudged.keyAnswer).toBe('offer-b-rate');

    // L5 seed 3 (one-fits): Offer B pays more ($1,560 vs $1,520) but has rotating evening shifts -> Offer A wins.
    const l5 = generateLevel(3, 5, CONTENT, LOOK);
    expect(l5.ask).toBe('schedule-fit');
    expect(l5.offerA.schedule).toBe('fixed');
    expect(l5.offerB.schedule).toBe('evenings');
    expect(l5.offerA.totalMonthlyValueCents).toBe(152_000);
    expect(l5.offerB.totalMonthlyValueCents).toBe(156_000);
    expect(l5.keyAnswer).toBe('offer-a-fixed');
  });

  it('generates exact net pay choices and realistic mistakes at level 1 across 40 seeds', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const level = generateLevel(seed, 1, CONTENT, LOOK);
      assertOfferMath(level.offerA, 'A', `L1 s${String(seed)} A`);
      assertOfferMath(level.offerB, 'B', `L1 s${String(seed)} B`);
      expect(level.offerA.employer.id).not.toBe(level.offerB.employer.id);
      expect(level.offerA.schedule).toBe('fixed');
      expect(level.offerB.schedule).toBe('fixed');
      expect(level.offerA.healthBenefitCents).toBe(0);
      expect(level.offerB.healthBenefitCents).toBe(0);
      expect(level.offerB.hourlyRateCents).toBe(level.offerA.hourlyRateCents + 100);
      expect(level.offerB.commuteCostCents).toBe(level.offerA.commuteCostCents + 14_000);

      expect(level.ask).toBe('net-a');
      const netA = level.offerA.monthlyGrossCents - level.offerA.commuteCostCents;
      const netB = level.offerB.monthlyGrossCents - level.offerB.commuteCostCents;
      expect(level.amountAnswer).toBe(netA);
      expect(level.amountChoices).toHaveLength(4);
      expect(new Set(level.amountChoices).size).toBe(4);
      expect(level.amountChoices).toContain(netA);
      expect(level.amountChoices).toContain(level.offerA.monthlyGrossCents);
      expect(level.amountChoices).toContain(level.offerA.monthlyGrossCents + level.offerA.commuteCostCents);
      expect(level.amountChoices).toContain(netB === netA ? netA - 5_000 : netB);

      expect(level.deltaAnswerId).toBeNull();
      expect(level.deltaChoices).toEqual([]);
      expect(level.keyAnswer).toBeNull();
      expect(level.keyChoices).toEqual([]);
    }
  });

  it('generates exact offer-comparison deltas, both winners, and 2x2 choices at levels 2 and 3', () => {
    for (const difficulty of [2, 3]) {
      const seenWinners = new Set<'A' | 'B'>();

      for (let seed = 1; seed <= 50; seed += 1) {
        const level = generateLevel(seed, difficulty, CONTENT, LOOK);
        assertOfferMath(level.offerA, 'A', `L${String(difficulty)} s${String(seed)} A`);
        assertOfferMath(level.offerB, 'B', `L${String(difficulty)} s${String(seed)} B`);
        expect(level.offerA.employer.id).not.toBe(level.offerB.employer.id);
        expect(level.offerA.schedule).toBe('fixed');
        expect(level.offerB.schedule).toBe('fixed');
        expect(level.ask).toBe(difficulty === 2 ? 'compare-net' : 'compare-health');

        const [lowerWage, higherWage] =
          level.offerA.hourlyRateCents < level.offerB.hourlyRateCents
            ? [level.offerA, level.offerB]
            : [level.offerB, level.offerA];
        expect(higherWage.hourlyRateCents - lowerWage.hourlyRateCents).toBe(100);
        expect(lowerWage.commuteCostCents).toBe(5_000);
        expect(higherWage.commuteCostCents).toBe(difficulty === 2 ? 20_000 : 12_000);
        expect(higherWage.healthBenefitCents).toBe(0);
        expect(difficulty === 2 ? [0] : [18_000, 22_000]).toContain(lowerWage.healthBenefitCents);

        const totalA = level.offerA.totalMonthlyValueCents;
        const totalB = level.offerB.totalMonthlyValueCents;
        expect(totalA).not.toBe(totalB);
        const winner: 'A' | 'B' = totalA > totalB ? 'A' : 'B';
        const loser: 'A' | 'B' = winner === 'A' ? 'B' : 'A';
        const diffCents = Math.abs(totalA - totalB);
        seenWinners.add(winner);

        expect(level.deltaAnswerId).toBe(`${winner}-${String(diffCents)}`);
        expect(level.deltaChoices).toHaveLength(4);
        expect(new Set(level.deltaChoices.map((c) => c.id)).size).toBe(4);

        // Choices form the 2x2 grid {winner, loser} x {exact diff, inflated altDiff}.
        for (const choice of level.deltaChoices) {
          expect(choice.id).toBe(`${choice.winner}-${String(choice.diffCents)}`);
          expect(['A', 'B']).toContain(choice.winner);
          expect(choice.diffCents).toBeGreaterThanOrEqual(diffCents);
        }
        const diffs = [...new Set(level.deltaChoices.map((c) => c.diffCents))].toSorted((a, b) => a - b);
        expect(diffs).toHaveLength(2);
        expect(diffs[0]).toBe(diffCents);
        expect([6_000, 8_000, 10_000]).toContain((diffs[1] ?? 0) - diffCents);
        expect(level.deltaChoices.filter((c) => c.winner === winner)).toHaveLength(2);
        expect(level.deltaChoices.filter((c) => c.winner === loser)).toHaveLength(2);

        expect(level.amountAnswer).toBeNull();
        expect(level.amountChoices).toEqual([]);
        expect(level.keyAnswer).toBeNull();
        expect(level.keyChoices).toEqual([]);
      }

      expect(seenWinners, `L${String(difficulty)} both A and B should win across seeds`).toEqual(new Set(['A', 'B']));
    }
  });

  it('generates varied, unambiguous effective-rate and schedule trade-offs at levels 4 and 5', () => {
    const l4Rates = new Set<string>();
    const l4HigherStickerWins = new Set<boolean>();
    const l4Answers = new Set<string | null>();
    const l5Answers = new Set<string | null>();
    const l5Sums = new Set<string>();
    const l5ScheduleCombos = new Set<string>();
    const l5BothFitHigherWageWins = new Set<boolean>();

    for (let seed = 1; seed <= 200; seed += 1) {
      const l4 = generateLevel(seed, 4, CONTENT, LOOK);
      assertOfferMath(l4.offerA, 'A', `L4 s${String(seed)} A`);
      assertOfferMath(l4.offerB, 'B', `L4 s${String(seed)} B`);
      expect(l4.offerA.employer.id).not.toBe(l4.offerB.employer.id);
      expect(l4.offerA.schedule).toBe('fixed');
      expect(l4.offerB.schedule).toBe('fixed');
      expect(l4.offerA.healthBenefitCents).toBe(0);
      expect(l4.offerB.healthBenefitCents).toBe(0);
      expect(l4.ask).toBe('effective-rate');
      expect(l4.amountAnswer).toBeNull();
      expect(l4.amountChoices).toEqual([]);
      expect(l4.deltaAnswerId).toBeNull();
      expect(l4.deltaChoices).toEqual([]);

      const rateA = l4.offerA.effectiveHourlyCents;
      const rateB = l4.offerB.effectiveHourlyCents;
      expect(Math.abs(rateA - rateB), `L4 s${String(seed)} effective rate gap >= $0.50/hr`).toBeGreaterThanOrEqual(50);
      expect(l4.keyAnswer).toBe(rateA > rateB ? 'offer-a-rate' : 'offer-b-rate');
      expect([...l4.keyChoices].toSorted()).toEqual(['equal-rate', 'offer-a-rate', 'offer-b-rate']);
      l4Answers.add(l4.keyAnswer);
      l4Rates.add(
        `${String(l4.offerA.hourlyRateCents)}:${String(l4.offerA.hoursPerWeek)}:${String(l4.offerB.commuteHoursPerWeek)}`,
      );
      const winner = l4.keyAnswer === 'offer-a-rate' ? l4.offerA : l4.offerB;
      const loser = l4.keyAnswer === 'offer-a-rate' ? l4.offerB : l4.offerA;
      // Distant offer always has a higher sticker wage and longer commute than the nearby offer.
      const [near, far] =
        l4.offerA.commuteHoursPerWeek < l4.offerB.commuteHoursPerWeek ? [l4.offerA, l4.offerB] : [l4.offerB, l4.offerA];
      expect(far.hourlyRateCents, `L4 s${String(seed)} distant offer sticker wage > nearby`).toBeGreaterThan(
        near.hourlyRateCents,
      );
      l4HigherStickerWins.add(winner.hourlyRateCents > loser.hourlyRateCents);

      const l5 = generateLevel(seed, 5, CONTENT, LOOK);
      assertOfferMath(l5.offerA, 'A', `L5 s${String(seed)} A`);
      assertOfferMath(l5.offerB, 'B', `L5 s${String(seed)} B`);
      expect(l5.offerA.employer.id).not.toBe(l5.offerB.employer.id);
      expect(l5.ask).toBe('schedule-fit');
      expect(l5.amountAnswer).toBeNull();
      expect(l5.amountChoices).toEqual([]);
      expect(l5.deltaAnswerId).toBeNull();
      expect(l5.deltaChoices).toEqual([]);
      expect([...l5.keyChoices].toSorted()).toEqual(['neither-fits', 'offer-a-fixed', 'offer-b-fixed']);

      const totalA = l5.offerA.totalMonthlyValueCents;
      const totalB = l5.offerB.totalMonthlyValueCents;
      const bothEvenings = l5.offerA.schedule === 'evenings' && l5.offerB.schedule === 'evenings';
      const bothFixed = l5.offerA.schedule === 'fixed' && l5.offerB.schedule === 'fixed';
      const expectedKey = bothEvenings
        ? 'neither-fits'
        : bothFixed
          ? totalA > totalB
            ? 'offer-a-fixed'
            : 'offer-b-fixed'
          : l5.offerA.schedule === 'fixed'
            ? 'offer-a-fixed'
            : 'offer-b-fixed';
      expect(l5.keyAnswer, `L5 s${String(seed)} schedule-fit winner`).toBe(expectedKey);

      // When both fit daytime, require a clear >= $50/mo gap.
      const effectiveBothFitGap = bothFixed ? Math.abs(totalA - totalB) : 5_000;
      expect(effectiveBothFitGap, `L5 s${String(seed)} both-fit gap >= $50`).toBeGreaterThanOrEqual(5_000);

      // When exactly one fits daytime, the conflicting evening offer tempts with a higher sticker hourly wage.
      const oneFitsTemptsHigher =
        bothEvenings || bothFixed
          ? true
          : (l5.offerA.schedule === 'evenings' ? l5.offerA.hourlyRateCents : l5.offerB.hourlyRateCents) >
            (l5.offerA.schedule === 'fixed' ? l5.offerA.hourlyRateCents : l5.offerB.hourlyRateCents);
      expect(oneFitsTemptsHigher, `L5 s${String(seed)} conflicting evening wage > daytime`).toBe(true);

      if (bothFixed) {
        const l5Win = l5.keyAnswer === 'offer-a-fixed' ? l5.offerA : l5.offerB;
        const l5Lose = l5.keyAnswer === 'offer-a-fixed' ? l5.offerB : l5.offerA;
        l5BothFitHigherWageWins.add(l5Win.hourlyRateCents > l5Lose.hourlyRateCents);
      }

      l5Answers.add(l5.keyAnswer);
      l5Sums.add(`${String(totalA)}:${String(totalB)}`);
      l5ScheduleCombos.add(`${l5.offerA.schedule}/${l5.offerB.schedule}`);
    }

    expect(l4Rates.size).toBeGreaterThanOrEqual(20);
    expect(l4Answers).toEqual(new Set(['offer-a-rate', 'offer-b-rate']));
    expect(l4HigherStickerWins).toEqual(new Set([true, false]));
    expect(l5Answers).toEqual(new Set(['offer-a-fixed', 'offer-b-fixed', 'neither-fits']));
    expect(l5Sums.size).toBeGreaterThanOrEqual(20);
    expect(l5BothFitHigherWageWins).toEqual(new Set([true, false]));
    expect(l5ScheduleCombos).toEqual(new Set(['fixed/fixed', 'evenings/evenings', 'fixed/evenings', 'evenings/fixed']));
  });

  it('clamps difficulty, stays deterministic per seed, and varies across seeds', () => {
    expect(generateLevel(9, 0, CONTENT, LOOK)).toEqual(generateLevel(9, 1, CONTENT, LOOK));
    expect(generateLevel(9, 8, CONTENT, LOOK)).toEqual(generateLevel(9, 5, CONTENT, LOOK));
    expect(generateLevel(9, 2.4, CONTENT, LOOK).difficulty).toBe(2);
    expect(generateLevel(9, 2.6, CONTENT, LOOK).difficulty).toBe(3);

    expect(generateLevel(25, 3, CONTENT, LOOK)).toEqual(generateLevel(25, 3, CONTENT, LOOK));
    const distinctGaps = new Set(
      Array.from({ length: 30 }, (_, i) => generateLevel(i + 1, 3, CONTENT, LOOK).deltaAnswerId),
    );
    expect(distinctGaps.size).toBeGreaterThan(4);
  });
});

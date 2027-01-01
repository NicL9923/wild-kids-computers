import { describe, expect, it } from 'vitest';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { generateLevel } from './level.ts';

const CONTENT = asContentBand('band-13-17');
const LOOK = asLookBand('band-13-17');

describe('compare-two-offers level generator', () => {
  it('generates exact net pay choices at level 1 across 30 seeds', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const level = generateLevel(seed, 1, CONTENT, LOOK);
      expect(level.offerA.employer.id).not.toBe(level.offerB.employer.id);
      expect(level.ask).toBe('net-a');
      expect(level.amountAnswer).toBe(level.offerA.monthlyGrossCents - level.offerA.commuteCostCents);
      expect(level.amountChoices).toHaveLength(4);
      expect(new Set(level.amountChoices).size).toBe(4);
      expect(level.amountChoices).toContain(level.amountAnswer);
    }
  });

  it('generates exact offer-comparison deltas at levels 2 and 3 across 30 seeds', () => {
    for (const difficulty of [2, 3]) {
      for (let seed = 1; seed <= 30; seed += 1) {
        const level = generateLevel(seed, difficulty, CONTENT, LOOK);
        expect(level.offerA.totalMonthlyValueCents).not.toBe(level.offerB.totalMonthlyValueCents);
        expect(level.deltaChoices).toHaveLength(4);
        expect(new Set(level.deltaChoices.map((c) => c.id)).size).toBe(4);
        expect(level.deltaChoices.filter((c) => c.id === level.deltaAnswerId)).toHaveLength(1);
      }
    }
  });

  it('generates varied, unambiguous effective-rate and schedule trade-offs at levels 4 and 5', () => {
    const l4Rates = new Set<string>();
    const l4HigherStickerWins = new Set<boolean>();
    const l5Answers = new Set<string | null>();
    const l5Sums = new Set<string>();
    const l5ScheduleCombos = new Set<string>();

    for (let seed = 1; seed <= 80; seed += 1) {
      const l4 = generateLevel(seed, 4, CONTENT, LOOK);
      expect(l4.ask).toBe('effective-rate');
      const expectedRateA = Math.round(
        (l4.offerA.monthlyGrossCents - l4.offerA.commuteCostCents) /
          ((l4.offerA.hoursPerWeek + l4.offerA.commuteHoursPerWeek) * 4),
      );
      const expectedRateB = Math.round(
        (l4.offerB.monthlyGrossCents - l4.offerB.commuteCostCents) /
          ((l4.offerB.hoursPerWeek + l4.offerB.commuteHoursPerWeek) * 4),
      );
      expect(l4.offerA.effectiveHourlyCents).toBe(expectedRateA);
      expect(l4.offerB.effectiveHourlyCents).toBe(expectedRateB);
      expect(Math.abs(expectedRateA - expectedRateB)).toBeGreaterThanOrEqual(50);
      expect(l4.keyAnswer).toBe(expectedRateA > expectedRateB ? 'offer-a-rate' : 'offer-b-rate');
      expect(l4.keyChoices).toContain(l4.keyAnswer);
      expect(new Set(l4.keyChoices).size).toBe(3);
      l4Rates.add(
        `${String(l4.offerA.hourlyRateCents)}:${String(l4.offerA.hoursPerWeek)}:${String(l4.offerB.commuteHoursPerWeek)}`,
      );
      const winner = l4.keyAnswer === 'offer-a-rate' ? l4.offerA : l4.offerB;
      const loser = l4.keyAnswer === 'offer-a-rate' ? l4.offerB : l4.offerA;
      l4HigherStickerWins.add(winner.hourlyRateCents > loser.hourlyRateCents);

      const l5 = generateLevel(seed, 5, CONTENT, LOOK);
      expect(l5.ask).toBe('schedule-fit');
      const totalA = l5.offerA.monthlyGrossCents + l5.offerA.healthBenefitCents - l5.offerA.commuteCostCents;
      const totalB = l5.offerB.monthlyGrossCents + l5.offerB.healthBenefitCents - l5.offerB.commuteCostCents;
      expect(l5.offerA.totalMonthlyValueCents).toBe(totalA);
      expect(l5.offerB.totalMonthlyValueCents).toBe(totalB);
      const expectedKey =
        l5.offerA.schedule === 'evenings' && l5.offerB.schedule === 'evenings'
          ? 'neither-fits'
          : l5.offerA.schedule === 'fixed' && l5.offerB.schedule === 'fixed'
            ? totalA > totalB
              ? 'offer-a-fixed'
              : 'offer-b-fixed'
            : l5.offerA.schedule === 'fixed'
              ? 'offer-a-fixed'
              : 'offer-b-fixed';
      const minGap =
        l5.offerA.schedule === 'fixed' && l5.offerB.schedule === 'fixed' ? Math.abs(totalA - totalB) : 5_000;
      expect(minGap).toBeGreaterThanOrEqual(5_000);
      expect(l5.keyAnswer).toBe(expectedKey);
      expect(l5.keyChoices).toContain(l5.keyAnswer);
      expect(new Set(l5.keyChoices).size).toBe(3);
      l5Answers.add(l5.keyAnswer);
      l5Sums.add(`${String(totalA)}:${String(totalB)}`);
      l5ScheduleCombos.add(`${l5.offerA.schedule}/${l5.offerB.schedule}`);
    }

    expect(l4Rates.size).toBeGreaterThanOrEqual(15);
    expect(l4HigherStickerWins).toEqual(new Set([true, false]));
    expect(l5Answers).toEqual(new Set(['offer-a-fixed', 'offer-b-fixed', 'neither-fits']));
    expect(l5Sums.size).toBeGreaterThanOrEqual(15);
    expect(l5ScheduleCombos.has('fixed/fixed')).toBe(true);
    expect(l5ScheduleCombos.has('evenings/evenings')).toBe(true);
  });
});

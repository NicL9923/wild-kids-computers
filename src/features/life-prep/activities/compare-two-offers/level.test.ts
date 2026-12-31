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

  it('generates unambiguous effective-rate and schedule trade-offs at levels 4 and 5', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const l4 = generateLevel(seed, 4, CONTENT, LOOK);
      expect(l4.ask).toBe('effective-rate');
      expect(l4.offerA.effectiveHourlyCents).not.toBe(l4.offerB.effectiveHourlyCents);
      expect(l4.keyChoices).toContain(l4.keyAnswer);
      expect(new Set(l4.keyChoices).size).toBe(3);

      const l5 = generateLevel(seed, 5, CONTENT, LOOK);
      expect(l5.ask).toBe('schedule-fit');
      expect(l5.offerA.schedule).not.toBe(l5.offerB.schedule);
      expect(l5.keyChoices).toContain(l5.keyAnswer);
      expect(new Set(l5.keyChoices).size).toBe(3);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { generateLevel, isPlanComplete, planTotalCents } from './level.ts';

const CONTENT = asContentBand('band-13-17');
const LOOK = asLookBand('band-13-17');

describe('run-a-home-for-a-week level generator', () => {
  it('generates a unique lowest unit price at level 1 across 30 seeds', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const level = generateLevel(seed, 1, CONTENT, LOOK);
      expect(level.mode).toBe('unit-price');
      expect(level.shelfOptions).toHaveLength(3);
      const rates = level.shelfOptions.map((o) => o.perUnitTenths);
      expect(new Set(rates).size).toBe(3);
      const minRate = Math.min(...rates);
      const winner = level.shelfOptions.find((o) => o.perUnitTenths === minRate);
      expect(winner?.id).toBe(level.shelfAnswer);
    }
  });

  it('starts empty and generates solvable weekly home plans at levels 2 to 5 across 30 seeds', () => {
    for (const difficulty of [2, 3, 4, 5]) {
      for (let seed = 1; seed <= 30; seed += 1) {
        const level = generateLevel(seed, difficulty, CONTENT, LOOK);
        expect(level.mode).toBe('week-plan');
        expect(level.starting).toEqual({ meal: null, laundry: null, cleaning: null });
        expect(isPlanComplete(level.starting)).toBe(false);
        expect(planTotalCents(level, level.starting)).toBe(level.repair?.priceCents ?? 0);
        expect(planTotalCents(level, level.starting)).toBeLessThanOrEqual(level.budgetCents);

        const bestSelection = {
          meal: 'meal-bulk' as const,
          laundry: 'laundry-conc' as const,
          cleaning: 'clean-basic' as const,
        };
        expect(isPlanComplete(bestSelection)).toBe(true);
        expect(planTotalCents(level, bestSelection)).toBeLessThanOrEqual(level.budgetCents);

        const priceySelection = {
          meal: difficulty === 5 ? ('meal-spoil' as const) : ('meal-takeout' as const),
          laundry: 'laundry-dropoff' as const,
          cleaning: 'clean-kit' as const,
        };
        expect(planTotalCents(level, priceySelection)).toBeGreaterThan(level.budgetCents);
      }
    }
  });

  it('adds home repairs from level 3 and the spoilable bulk pack at level 5', () => {
    expect(generateLevel(4, 2, CONTENT, LOOK).repair).toBeNull();
    expect(generateLevel(4, 3, CONTENT, LOOK).repair).not.toBeNull();
    expect(generateLevel(4, 5, CONTENT, LOOK).mealOptions.some((o) => o.id === 'meal-spoil')).toBe(true);
  });
});

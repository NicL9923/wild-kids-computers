import { describe, expect, it } from 'vitest';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { generateLevel, isPlanComplete, planTotalCents } from './level.ts';

const CONTENT = asContentBand('band-13-17');
const LOOK = asLookBand('band-13-17');

const EXPECTED_SHELF_TABLES = {
  'soap:medium': {
    small: { id: 'small', priceCents: 640, units: 16, unitLabel: 'load', perUnitTenths: 40 },
    medium: { id: 'medium', priceCents: 840, units: 32, unitLabel: 'load', perUnitTenths: 26.3 },
    family: { id: 'family', priceCents: 1_680, units: 50, unitLabel: 'load', perUnitTenths: 33.6 },
  },
  'soap:family': {
    small: { id: 'small', priceCents: 640, units: 16, unitLabel: 'load', perUnitTenths: 40 },
    medium: { id: 'medium', priceCents: 1_120, units: 32, unitLabel: 'load', perUnitTenths: 35 },
    family: { id: 'family', priceCents: 1_200, units: 50, unitLabel: 'load', perUnitTenths: 24 },
  },
  'food:medium': {
    small: { id: 'small', priceCents: 320, units: 10, unitLabel: 'oz', perUnitTenths: 32 },
    medium: { id: 'medium', priceCents: 480, units: 24, unitLabel: 'oz', perUnitTenths: 20 },
    family: { id: 'family', priceCents: 1_080, units: 40, unitLabel: 'oz', perUnitTenths: 27 },
  },
  'food:family': {
    small: { id: 'small', priceCents: 320, units: 10, unitLabel: 'oz', perUnitTenths: 32 },
    medium: { id: 'medium', priceCents: 640, units: 24, unitLabel: 'oz', perUnitTenths: 26.7 },
    family: { id: 'family', priceCents: 720, units: 40, unitLabel: 'oz', perUnitTenths: 18 },
  },
} as const;

const WEEK_LEVEL_RULES = [
  {
    difficulty: 2,
    repairCents: null,
    cushionCents: 1_400,
    thirdMealId: 'meal-takeout' as const,
    thirdMealOffsetCents: 3_000,
    // $14 cushion allows upgrading meals (+$12), but takeout (+$30) breaks budget.
    fittingUpgrade: { meal: 'meal-mid' as const, laundry: 'laundry-conc' as const, cleaning: 'clean-basic' as const },
    fittingRemainingCents: 200,
    breakingChoice: {
      meal: 'meal-takeout' as const,
      laundry: 'laundry-conc' as const,
      cleaning: 'clean-basic' as const,
    },
    breakingOverByCents: 1_600,
  },
  {
    difficulty: 3,
    repairCents: 900,
    cushionCents: 1_000,
    thirdMealId: 'meal-takeout' as const,
    thirdMealOffsetCents: 3_000,
    // $10 cushion allows pods (+$6), but mid-meals (+$12) breaks budget.
    fittingUpgrade: { meal: 'meal-bulk' as const, laundry: 'laundry-pods' as const, cleaning: 'clean-basic' as const },
    fittingRemainingCents: 400,
    breakingChoice: { meal: 'meal-mid' as const, laundry: 'laundry-conc' as const, cleaning: 'clean-basic' as const },
    breakingOverByCents: 200,
  },
  {
    difficulty: 4,
    repairCents: 1_200,
    cushionCents: 600,
    thirdMealId: 'meal-takeout' as const,
    thirdMealOffsetCents: 3_000,
    // $6 cushion hits exact $0 remaining with one +$6 upgrade, but two +$6 upgrades go over.
    fittingUpgrade: { meal: 'meal-bulk' as const, laundry: 'laundry-pods' as const, cleaning: 'clean-basic' as const },
    fittingRemainingCents: 0,
    breakingChoice: { meal: 'meal-bulk' as const, laundry: 'laundry-pods' as const, cleaning: 'clean-wipes' as const },
    breakingOverByCents: 600,
  },
  {
    difficulty: 5,
    repairCents: 1_400,
    cushionCents: 400,
    thirdMealId: 'meal-spoil' as const,
    thirdMealOffsetCents: 2_200,
    // $4 cushion: only the cheapest balanced combo fits; spoilable bulk crate (+$22) breaks budget by $18.
    fittingUpgrade: { meal: 'meal-bulk' as const, laundry: 'laundry-conc' as const, cleaning: 'clean-basic' as const },
    fittingRemainingCents: 400,
    breakingChoice: { meal: 'meal-spoil' as const, laundry: 'laundry-conc' as const, cleaning: 'clean-basic' as const },
    breakingOverByCents: 1_800,
  },
] as const;

describe('run-a-home-for-a-week level generator', () => {
  it('returns the same level for the same seed and clamps difficulty to 1..5', () => {
    for (const difficulty of [1, 2, 3, 4, 5]) {
      expect(generateLevel(17, difficulty, CONTENT, LOOK)).toEqual(generateLevel(17, difficulty, CONTENT, LOOK));
    }
    expect(generateLevel(7, 0, CONTENT, LOOK).difficulty).toBe(1);
    expect(generateLevel(7, -4, CONTENT, LOOK).difficulty).toBe(1);
    expect(generateLevel(7, 1.4, CONTENT, LOOK).difficulty).toBe(1);
    expect(generateLevel(7, 1.6, CONTENT, LOOK).difficulty).toBe(2);
    expect(generateLevel(7, 6, CONTENT, LOOK).difficulty).toBe(5);
    expect(generateLevel(7, 99, CONTENT, LOOK).difficulty).toBe(5);
  });

  it('requires all three categories before a weekly plan counts as complete', () => {
    expect(isPlanComplete({ meal: null, laundry: null, cleaning: null })).toBe(false);
    expect(isPlanComplete({ meal: null, laundry: 'laundry-conc', cleaning: 'clean-basic' })).toBe(false);
    expect(isPlanComplete({ meal: 'meal-bulk', laundry: null, cleaning: 'clean-basic' })).toBe(false);
    expect(isPlanComplete({ meal: 'meal-bulk', laundry: 'laundry-conc', cleaning: null })).toBe(false);
    expect(isPlanComplete({ meal: 'meal-bulk', laundry: 'laundry-conc', cleaning: 'clean-basic' })).toBe(true);
    expect(isPlanComplete({ meal: 'meal-spoil', laundry: 'laundry-dropoff', cleaning: 'clean-kit' })).toBe(true);
  });

  it('adds each chosen category and any required repair into the weekly plan total', () => {
    // Level 2 has no repair; test each category individually and combined.
    const l2 = generateLevel(1, 2, CONTENT, LOOK);
    const bulkL2 = l2.mealOptions[0]?.priceCents ?? 0;
    expect([3_400, 3_600, 3_800]).toContain(bulkL2);

    expect(planTotalCents(l2, { meal: null, laundry: null, cleaning: null })).toBe(0);
    expect(planTotalCents(l2, { meal: 'meal-bulk', laundry: null, cleaning: null })).toBe(bulkL2);
    expect(planTotalCents(l2, { meal: 'meal-mid', laundry: null, cleaning: null })).toBe(bulkL2 + 1_200);
    expect(planTotalCents(l2, { meal: 'meal-takeout', laundry: null, cleaning: null })).toBe(bulkL2 + 3_000);
    expect(planTotalCents(l2, { meal: null, laundry: 'laundry-conc', cleaning: null })).toBe(900);
    expect(planTotalCents(l2, { meal: null, laundry: 'laundry-pods', cleaning: null })).toBe(1_500);
    expect(planTotalCents(l2, { meal: null, laundry: 'laundry-dropoff', cleaning: null })).toBe(2_800);
    expect(planTotalCents(l2, { meal: null, laundry: null, cleaning: 'clean-basic' })).toBe(700);
    expect(planTotalCents(l2, { meal: null, laundry: null, cleaning: 'clean-wipes' })).toBe(1_300);
    expect(planTotalCents(l2, { meal: null, laundry: null, cleaning: 'clean-kit' })).toBe(2_100);
    // Combined: mid meal + pods ($15) + wipes ($13) + $0 repair
    expect(planTotalCents(l2, { meal: 'meal-mid', laundry: 'laundry-pods', cleaning: 'clean-wipes' })).toBe(
      bulkL2 + 1_200 + 1_500 + 1_300,
    );
    // An option from another level (meal-spoil on L2) safely contributes 0.
    expect(planTotalCents(l2, { meal: 'meal-spoil', laundry: 'laundry-conc', cleaning: 'clean-basic' })).toBe(1_600);

    // Level 3 includes a $9.00 repair in every total, even before selections are picked.
    const l3 = generateLevel(1, 3, CONTENT, LOOK);
    const bulkL3 = l3.mealOptions[0]?.priceCents ?? 0;
    expect(planTotalCents(l3, { meal: null, laundry: null, cleaning: null })).toBe(900);
    expect(planTotalCents(l3, { meal: 'meal-bulk', laundry: 'laundry-pods', cleaning: 'clean-kit' })).toBe(
      bulkL3 + 1_500 + 2_100 + 900,
    );

    // Level 5 includes a $14.00 repair and ignores L2-L4 takeout if passed.
    const l5 = generateLevel(1, 5, CONTENT, LOOK);
    const bulkL5 = l5.mealOptions[0]?.priceCents ?? 0;
    expect(planTotalCents(l5, { meal: 'meal-spoil', laundry: 'laundry-conc', cleaning: 'clean-basic' })).toBe(
      bulkL5 + 2_200 + 900 + 700 + 1_400,
    );
    expect(planTotalCents(l5, { meal: 'meal-takeout', laundry: null, cleaning: null })).toBe(1_400);
  });

  it('computes exact hand-checked unit prices and varies items, winners, and tag order at level 1', () => {
    const itemsSeen = new Set<string>();
    const winnersSeen = new Set<string>();
    const ordersSeen = new Set<string>();

    for (let seed = 1; seed <= 60; seed += 1) {
      const level = generateLevel(seed, 1, CONTENT, LOOK);
      expect(level.difficulty).toBe(1);
      expect(level.mode).toBe('unit-price');
      expect(level.budgetCents).toBe(0);
      expect(level.repair).toBeNull();
      expect(level.mealOptions).toEqual([]);
      expect(level.laundryOptions).toEqual([]);
      expect(level.cleaningOptions).toEqual([]);
      expect(level.starting).toEqual({ meal: null, laundry: null, cleaning: null });

      expect(['oats', 'rice', 'soap', 'beans']).toContain(level.shelfItem);
      expect(['medium', 'family']).toContain(level.shelfAnswer);
      const item = level.shelfItem ?? 'oats';
      const winnerKey = level.shelfAnswer === 'medium' ? 'medium' : 'family';
      itemsSeen.add(item);
      winnersSeen.add(winnerKey);

      expect(level.shelfOptions).toHaveLength(3);
      ordersSeen.add(level.shelfOptions.map((o) => o.id).join(','));

      const small = level.shelfOptions.find((o) => o.id === 'small');
      const medium = level.shelfOptions.find((o) => o.id === 'medium');
      const family = level.shelfOptions.find((o) => o.id === 'family');
      const tableKey = `${item === 'soap' ? 'soap' : 'food'}:${winnerKey}` as const;
      const expected = EXPECTED_SHELF_TABLES[tableKey];

      // Exact hand-calculated shelf prices, unit counts, unit labels, and unit prices (tenths of a cent).
      expect(small).toEqual(expected.small);
      expect(medium).toEqual(expected.medium);
      expect(family).toEqual(expected.family);

      const rates = level.shelfOptions.map((o) => o.perUnitTenths);
      expect(new Set(rates).size, `seed ${String(seed)} must have three distinct unit prices`).toBe(3);
      const lowest = level.shelfOptions.reduce((a, b) => (b.perUnitTenths < a.perUnitTenths ? b : a));
      expect(level.shelfAnswer).toBe(lowest.id);
    }

    expect(itemsSeen).toEqual(new Set(['oats', 'rice', 'soap', 'beans']));
    expect(winnersSeen).toEqual(new Set(['medium', 'family']));
    expect(ordersSeen.size).toBeGreaterThanOrEqual(4);
  });

  it('enforces exact repair costs, tightening budgets, and the L5 spoilable bulk trap across levels 2 to 5', () => {
    const bulkPricesSeen = new Set<number>();
    const repairsSeen = new Set<string>();

    for (const rule of WEEK_LEVEL_RULES) {
      for (let seed = 1; seed <= 60; seed += 1) {
        const level = generateLevel(seed, rule.difficulty, CONTENT, LOOK);
        expect(level.difficulty).toBe(rule.difficulty);
        expect(level.mode).toBe('week-plan');
        expect(level.shelfItem).toBeNull();
        expect(level.shelfOptions).toEqual([]);
        expect(level.shelfAnswer).toBeNull();
        expect(level.starting).toEqual({ meal: null, laundry: null, cleaning: null });

        // Repairs start at L3 and scale up with difficulty.
        expect(level.repair?.priceCents ?? null).toBe(rule.repairCents);
        const repairId = level.repair?.id;
        expect(
          repairId === undefined
            ? rule.repairCents === null
            : ['washer', 'filter', 'bulbs', 'draft'].includes(repairId),
        ).toBe(true);
        if (repairId !== undefined) repairsSeen.add(repairId);

        // Meal options: bulk ($34/$36/$38), mid (+$12), takeout (+$30) or spoilable bulk (+$22 at L5).
        expect(level.mealOptions).toHaveLength(3);
        const [bulkOpt, midOpt, thirdOpt] = level.mealOptions;
        expect(bulkOpt?.id).toBe('meal-bulk');
        expect(midOpt?.id).toBe('meal-mid');
        expect(thirdOpt?.id).toBe(rule.thirdMealId);
        const bulkCents = bulkOpt?.priceCents ?? 0;
        expect([3_400, 3_600, 3_800]).toContain(bulkCents);
        bulkPricesSeen.add(bulkCents);
        expect(midOpt?.priceCents).toBe(bulkCents + 1_200);
        expect(thirdOpt?.priceCents).toBe(bulkCents + rule.thirdMealOffsetCents);

        // Laundry and cleaning options carry fixed, ordered unit-price tiers.
        expect(level.laundryOptions.map((o) => [o.id, o.priceCents])).toEqual([
          ['laundry-conc', 900],
          ['laundry-pods', 1_500],
          ['laundry-dropoff', 2_800],
        ]);
        expect(level.cleaningOptions.map((o) => [o.id, o.priceCents])).toEqual([
          ['clean-basic', 700],
          ['clean-wipes', 1_300],
          ['clean-kit', 2_100],
        ]);

        // Every option card displays a non-empty unit-price detail label.
        for (const opt of [...level.mealOptions, ...level.laundryOptions, ...level.cleaningOptions]) {
          expect(opt.detail.trim().length, `option ${opt.id} must show a unit-price detail`).toBeGreaterThan(0);
        }

        // Exact weekly budget = cheapest full plan + level cushion.
        const cheapestTotal = bulkCents + 900 + 700 + (rule.repairCents ?? 0);
        expect(level.budgetCents).toBe(cheapestTotal + rule.cushionCents);

        const cheapestPlan = {
          meal: 'meal-bulk' as const,
          laundry: 'laundry-conc' as const,
          cleaning: 'clean-basic' as const,
        };
        expect(planTotalCents(level, cheapestPlan)).toBe(cheapestTotal);
        expect(level.budgetCents - planTotalCents(level, cheapestPlan)).toBe(rule.cushionCents);

        // Level-specific budget boundaries.
        expect(level.budgetCents - planTotalCents(level, rule.fittingUpgrade)).toBe(rule.fittingRemainingCents);
        expect(planTotalCents(level, rule.breakingChoice) - level.budgetCents).toBe(rule.breakingOverByCents);
      }
    }

    // At L5 even a single +$6 upgrade (pods) breaks the $4 cushion by $2.
    const l5Sample = generateLevel(1, 5, CONTENT, LOOK);
    expect(
      planTotalCents(l5Sample, { meal: 'meal-bulk', laundry: 'laundry-pods', cleaning: 'clean-basic' }) -
        l5Sample.budgetCents,
    ).toBe(200);

    expect(bulkPricesSeen).toEqual(new Set([3_400, 3_600, 3_800]));
    expect(repairsSeen).toEqual(new Set(['washer', 'filter', 'bulbs', 'draft']));
  });
});

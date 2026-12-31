import { createRandom } from '../../../../core/activityKit/random.ts';
import type { ContentBand, LookBand } from '../../../../core/bands.ts';
import { unitPriceCents } from '../../town/money.ts';

export type ShelfItemId = 'oats' | 'rice' | 'soap' | 'beans';
export type PackSizeId = 'small' | 'medium' | 'family';
export type RepairId = 'washer' | 'filter' | 'bulbs' | 'draft';
type MealOptionId = 'meal-bulk' | 'meal-mid' | 'meal-takeout' | 'meal-spoil';
type LaundryOptionId = 'laundry-conc' | 'laundry-pods' | 'laundry-dropoff';
type CleanOptionId = 'clean-basic' | 'clean-wipes' | 'clean-kit';

interface ShelfOption {
  readonly id: PackSizeId;
  readonly priceCents: number;
  readonly units: number;
  readonly unitLabel: 'oz' | 'load';
  readonly perUnitTenths: number;
}

interface CategoryOption<ID extends string> {
  readonly id: ID;
  readonly priceCents: number;
  readonly detail: string;
}

export interface WeekPlanSelections {
  readonly meal: MealOptionId | null;
  readonly laundry: LaundryOptionId | null;
  readonly cleaning: CleanOptionId | null;
}

export interface HomeWeekLevel {
  readonly difficulty: number;
  readonly mode: 'unit-price' | 'week-plan';
  /** For L1 unit-price mode. */
  readonly shelfItem: ShelfItemId | null;
  readonly shelfOptions: readonly ShelfOption[];
  readonly shelfAnswer: PackSizeId | null;
  /** For L2-L5 week-plan mode. */
  readonly budgetCents: number;
  readonly repair: { readonly id: RepairId; readonly priceCents: number } | null;
  readonly mealOptions: readonly CategoryOption<MealOptionId>[];
  readonly laundryOptions: readonly CategoryOption<LaundryOptionId>[];
  readonly cleaningOptions: readonly CategoryOption<CleanOptionId>[];
  /** Always starts empty so the teen builds the weekly plan from scratch. */
  readonly starting: WeekPlanSelections;
}

export function isPlanComplete(selections: WeekPlanSelections): boolean {
  return selections.meal !== null && selections.laundry !== null && selections.cleaning !== null;
}

export function planTotalCents(level: HomeWeekLevel, selections: WeekPlanSelections): number {
  const meal =
    selections.meal === null ? 0 : (level.mealOptions.find((o) => o.id === selections.meal)?.priceCents ?? 0);
  const laundry =
    selections.laundry === null ? 0 : (level.laundryOptions.find((o) => o.id === selections.laundry)?.priceCents ?? 0);
  const cleaning =
    selections.cleaning === null
      ? 0
      : (level.cleaningOptions.find((o) => o.id === selections.cleaning)?.priceCents ?? 0);
  const repair = level.repair?.priceCents ?? 0;
  return meal + laundry + cleaning + repair;
}

/**
 * Generates a pure weekly home & unit-price level.
 * - L1: Compare 3 grocery shelf tags by unit price ($/oz or $/load) and tap the best value tag.
 * - L2: Build a weekly plan (starting empty) for meals + laundry + cleaning within budget.
 * - L3 & L4: Add a required small home repair and tighter budget.
 * - L5 (past): Tight budget + repair + a spoilable bulk trap whose low unit price still breaks the weekly budget.
 */
export function generateLevel(
  seed: number,
  difficulty: number,
  _contentBand?: ContentBand,
  _lookBand?: LookBand,
): HomeWeekLevel {
  const rng = createRandom(seed);
  const level = Math.max(1, Math.min(5, Math.round(difficulty)));

  const emptyStart: WeekPlanSelections = {
    meal: null,
    laundry: null,
    cleaning: null,
  };

  if (level === 1) {
    const shelfItem = rng.pick<ShelfItemId>(['oats', 'rice', 'soap', 'beans']);
    const unitLabel = shelfItem === 'soap' ? 'load' : 'oz';
    const winner = rng.pick<PackSizeId>(['medium', 'family']);
    const baseOptions: ShelfOption[] =
      shelfItem === 'soap'
        ? [
            { id: 'small', priceCents: 640, units: 16, unitLabel, perUnitTenths: unitPriceCents(640, 16) },
            {
              id: 'medium',
              priceCents: winner === 'medium' ? 840 : 1_120,
              units: 32,
              unitLabel,
              perUnitTenths: unitPriceCents(winner === 'medium' ? 840 : 1_120, 32),
            },
            {
              id: 'family',
              priceCents: winner === 'family' ? 1_200 : 1_680,
              units: 50,
              unitLabel,
              perUnitTenths: unitPriceCents(winner === 'family' ? 1_200 : 1_680, 50),
            },
          ]
        : [
            { id: 'small', priceCents: 320, units: 10, unitLabel, perUnitTenths: unitPriceCents(320, 10) },
            {
              id: 'medium',
              priceCents: winner === 'medium' ? 480 : 640,
              units: 24,
              unitLabel,
              perUnitTenths: unitPriceCents(winner === 'medium' ? 480 : 640, 24),
            },
            {
              id: 'family',
              priceCents: winner === 'family' ? 720 : 1_080,
              units: 40,
              unitLabel,
              perUnitTenths: unitPriceCents(winner === 'family' ? 720 : 1_080, 40),
            },
          ];

    const best = baseOptions.reduce((a, b) => (b.perUnitTenths < a.perUnitTenths ? b : a));
    return {
      difficulty: level,
      mode: 'unit-price',
      shelfItem,
      shelfOptions: rng.shuffle(baseOptions),
      shelfAnswer: best.id,
      budgetCents: 0,
      repair: null,
      mealOptions: [],
      laundryOptions: [],
      cleaningOptions: [],
      starting: emptyStart,
    };
  }

  const bulkMealCents = rng.pick([3_400, 3_600, 3_800]);
  const midMealCents = bulkMealCents + 1_200;
  const takeoutMealCents = bulkMealCents + 3_000;
  const spoilMealCents = bulkMealCents + 2_200;

  const mealOptions: CategoryOption<MealOptionId>[] =
    level === 5
      ? [
          { id: 'meal-bulk', priceCents: bulkMealCents, detail: '$0.24/oz' },
          { id: 'meal-mid', priceCents: midMealCents, detail: '$0.38/oz' },
          { id: 'meal-spoil', priceCents: spoilMealCents, detail: '$0.21/oz (spoil risk)' },
        ]
      : [
          { id: 'meal-bulk', priceCents: bulkMealCents, detail: '$0.24/oz' },
          { id: 'meal-mid', priceCents: midMealCents, detail: '$0.38/oz' },
          { id: 'meal-takeout', priceCents: takeoutMealCents, detail: '$0.95/oz' },
        ];

  const laundryOptions: CategoryOption<LaundryOptionId>[] = [
    { id: 'laundry-conc', priceCents: 900, detail: '$0.23/load' },
    { id: 'laundry-pods', priceCents: 1_500, detail: '$0.75/load' },
    { id: 'laundry-dropoff', priceCents: 2_800, detail: '$1.40/load' },
  ];

  const cleaningOptions: CategoryOption<CleanOptionId>[] = [
    { id: 'clean-basic', priceCents: 700, detail: '$0.18/use' },
    { id: 'clean-wipes', priceCents: 1_300, detail: '$0.43/use' },
    { id: 'clean-kit', priceCents: 2_100, detail: '$0.70/use' },
  ];

  const repair =
    level >= 3
      ? {
          id: rng.pick<RepairId>(['washer', 'filter', 'bulbs', 'draft']),
          priceCents: level === 3 ? 900 : level === 4 ? 1_200 : 1_400,
        }
      : null;

  const minPossible = bulkMealCents + 900 + 700 + (repair?.priceCents ?? 0);
  const cushion = level === 2 ? 1_400 : level === 3 ? 1_000 : level === 4 ? 600 : 400;
  const budgetCents = minPossible + cushion;

  return {
    difficulty: level,
    mode: 'week-plan',
    shelfItem: null,
    shelfOptions: [],
    shelfAnswer: null,
    budgetCents,
    repair,
    mealOptions,
    laundryOptions,
    cleaningOptions,
    starting: emptyStart,
  };
}

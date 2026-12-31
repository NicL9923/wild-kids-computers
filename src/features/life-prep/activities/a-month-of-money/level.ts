import { createRandom } from '../../../../core/activityKit/random.ts';
import type { ContentBand, LookBand } from '../../../../core/bands.ts';
import { PRETEND_PEOPLE, type PretendPerson } from '../../town/cedarCreek.ts';

export type FlexCategoryId = 'savings' | 'dining' | 'fun' | 'gear';
export type SurpriseKind = 'tire' | 'clinic' | 'coat' | 'phone';

interface BudgetNeeds {
  readonly rentCents: number;
  readonly utilitiesCents: number;
  readonly groceriesCents: number;
  readonly transitCents: number;
}

export interface BudgetAllocations {
  readonly savings: number;
  readonly dining: number;
  readonly fun: number;
  readonly gear: number;
}

interface SurpriseBill {
  readonly kind: SurpriseKind;
  readonly amountCents: number;
  /** Minimum savings to keep after handling the surprise bill. */
  readonly minSavingsAfterCents: number;
}

export interface MonthMoneyLevel {
  readonly difficulty: number;
  readonly person: PretendPerson;
  readonly incomeCents: number;
  readonly needs: BudgetNeeds;
  readonly totalNeedsCents: number;
  readonly savingsGoalCents: number;
  readonly starting: BudgetAllocations;
  readonly stepCents: number;
  readonly surprise: SurpriseBill | null;
}

const STEP_CENTS = 2_500; // $25 increments

function totalFlexCents(alloc: BudgetAllocations): number {
  return alloc.savings + alloc.dining + alloc.fun + alloc.gear;
}

export function evaluateBudget(
  level: MonthMoneyLevel,
  alloc: BudgetAllocations,
  withSurprise: boolean,
): {
  readonly requiredCents: number;
  readonly totalPlannedCents: number;
  readonly remainingCents: number;
  readonly minSavingsCents: number;
  readonly ok: boolean;
  readonly reason: 'ok' | 'over-budget' | 'low-savings';
} {
  const surpriseAmount = withSurprise && level.surprise !== null ? level.surprise.amountCents : 0;
  const requiredCents = level.totalNeedsCents + surpriseAmount;
  const totalPlannedCents = requiredCents + totalFlexCents(alloc);
  const remainingCents = level.incomeCents - totalPlannedCents;
  const minSavingsCents =
    withSurprise && level.surprise !== null ? level.surprise.minSavingsAfterCents : level.savingsGoalCents;

  if (remainingCents < 0) {
    return { requiredCents, totalPlannedCents, remainingCents, minSavingsCents, ok: false, reason: 'over-budget' };
  }
  if (alloc.savings < minSavingsCents) {
    return { requiredCents, totalPlannedCents, remainingCents, minSavingsCents, ok: false, reason: 'low-savings' };
  }
  return { requiredCents, totalPlannedCents, remainingCents, minSavingsCents, ok: true, reason: 'ok' };
}

/**
 * Generates a pure Cedar Creek monthly budget level (every value in multiples of $25 / 2,500 cents).
 * - L1: Straightforward monthly plan (cover needs + savings goal).
 * - L2: Tighter wants margin and higher savings goal.
 * - L3: Adds a mid-month surprise bill ($75-$125) in phase 2.
 * - L4: Larger surprise bill ($125-$175) with tighter room.
 * - L5 (past): Tight take-home pay + surprise bill while protecting an emergency savings floor.
 */
export function generateLevel(
  seed: number,
  difficulty: number,
  _contentBand?: ContentBand,
  _lookBand?: LookBand,
): MonthMoneyLevel {
  const rng = createRandom(seed);
  const level = Math.max(1, Math.min(5, Math.round(difficulty)));
  const person = rng.pick(PRETEND_PEOPLE);

  const rentCents = rng.pick([65_000, 70_000, 75_000]);
  const utilitiesCents = rng.pick([12_500, 15_000]);
  const groceriesCents = rng.pick([25_000, 27_500, 30_000]);
  const transitCents = rng.pick([7_500, 10_000]);
  const needs: BudgetNeeds = { rentCents, utilitiesCents, groceriesCents, transitCents };
  const totalNeedsCents = rentCents + utilitiesCents + groceriesCents + transitCents;

  const extraMargin =
    level <= 2 ? rng.pick([47_500, 52_500, 57_500]) : level <= 4 ? rng.pick([45_000, 50_000]) : 42_500;
  const incomeCents = totalNeedsCents + extraMargin;

  const savingsGoalCents =
    level === 1 ? 15_000 : level === 2 ? 20_000 : level === 3 ? 17_500 : level === 4 ? 20_000 : 20_000;

  // Starting wants intentionally overspend or under-save so the teen must make real trade-offs.
  const starting: BudgetAllocations = {
    savings: Math.max(5_000, savingsGoalCents - rng.pick([7_500, 10_000])),
    dining: rng.pick([17_500, 20_000, 22_500]),
    fun: rng.pick([12_500, 15_000]),
    gear: rng.pick([12_500, 15_000]),
  };

  let surprise: SurpriseBill | null = null;
  if (level >= 3) {
    const kind = rng.pick<SurpriseKind>(['tire', 'clinic', 'coat', 'phone']);
    const amountCents = level === 3 ? rng.pick([7_500, 10_000]) : level === 4 ? rng.pick([12_500, 15_000]) : 15_000;
    const minSavingsAfterCents = level === 5 ? 10_000 : 5_000;
    surprise = { kind, amountCents, minSavingsAfterCents };
  }

  return {
    difficulty: level,
    person,
    incomeCents,
    needs,
    totalNeedsCents,
    savingsGoalCents,
    starting,
    stepCents: STEP_CENTS,
    surprise,
  };
}

import { createRandom } from '../../../../core/activityKit/random.ts';
import type { ContentBand, LookBand } from '../../../../core/bands.ts';
import { PRETEND_PEOPLE, type PretendPerson } from '../../town/cedarCreek.ts';

export type FlexCategoryId = 'savings' | 'dining' | 'fun' | 'gear';
export type SurpriseKind = 'tire' | 'clinic' | 'coat' | 'phone';
export type WeekNumber = 1 | 2 | 3 | 4;

interface BudgetNeeds {
  readonly rentCents: number;
  readonly utilitiesCents: number;
  readonly groceriesW2Cents: number;
  readonly groceriesW3Cents: number;
  readonly transitCents: number;
  readonly phoneW4Cents: number;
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
  readonly day: number;
  readonly week: WeekNumber;
  /** Minimum savings to keep after handling the surprise bill. */
  readonly minSavingsAfterCents: number;
}

export interface MonthMoneyLevel {
  readonly difficulty: number;
  readonly person: PretendPerson;
  /** Paycheck 1 arrives Day 1 (Week 1). */
  readonly paycheck1Cents: number;
  /** Paycheck 2 arrives Day 15 (Week 3). */
  readonly paycheck2Cents: number;
  readonly incomeCents: number;
  readonly needs: BudgetNeeds;
  readonly totalNeedsCents: number;
  readonly savingsGoalCents: number;
  readonly starting: BudgetAllocations;
  /** Starting week where the savings transfer is scheduled (starts in Week 2 so timing matters). */
  readonly startingSavingsWeek: WeekNumber;
  readonly stepCents: number;
  readonly surprise: SurpriseBill | null;
}

const STEP_CENTS = 2_500; // $25 increments

function totalFlexCents(alloc: BudgetAllocations): number {
  return alloc.savings + alloc.dining + alloc.fun + alloc.gear;
}

export interface BudgetEvaluation {
  readonly requiredCents: number;
  readonly totalPlannedCents: number;
  readonly remainingCents: number;
  readonly minSavingsCents: number;
  /** Running cash balance at the end of Weeks 1, 2, 3, and 4. */
  readonly weekBalances: readonly [number, number, number, number];
  /** First week whose running balance drops below $0, or null if every week stays covered. */
  readonly firstShortWeek: WeekNumber | null;
  readonly ok: boolean;
  readonly reason: 'ok' | 'over-budget' | 'timing-short' | 'low-savings';
}

export function evaluateBudget(
  level: MonthMoneyLevel,
  alloc: BudgetAllocations,
  withSurprise: boolean,
  savingsWeek: WeekNumber = 3,
): BudgetEvaluation {
  const surpriseAmount = withSurprise && level.surprise !== null ? level.surprise.amountCents : 0;
  const surpriseWeek = withSurprise && level.surprise !== null ? level.surprise.week : null;
  const requiredCents = level.totalNeedsCents + surpriseAmount;
  const totalPlannedCents = requiredCents + totalFlexCents(alloc);
  const remainingCents = level.incomeCents - totalPlannedCents;
  const minSavingsCents =
    withSurprise && level.surprise !== null ? level.surprise.minSavingsAfterCents : level.savingsGoalCents;

  // Week 1 (Days 1-7): Paycheck 1 arrives Day 1; Rent Day 1; Transit Day 2.
  const w1 =
    level.paycheck1Cents -
    level.needs.rentCents -
    level.needs.transitCents -
    (savingsWeek === 1 ? alloc.savings : 0) -
    (surpriseWeek === 1 ? surpriseAmount : 0);

  // Week 2 (Days 8-14): Utilities Day 10; Groceries (part 1) Day 12; Dining wants in Week 2.
  const w2 =
    w1 -
    level.needs.utilitiesCents -
    level.needs.groceriesW2Cents -
    alloc.dining -
    (savingsWeek === 2 ? alloc.savings : 0) -
    (surpriseWeek === 2 ? surpriseAmount : 0);

  // Week 3 (Days 15-21): Paycheck 2 arrives Day 15; Groceries (part 2) Day 18; Clothes/gear in Week 3.
  const w3 =
    w2 +
    level.paycheck2Cents -
    level.needs.groceriesW3Cents -
    alloc.gear -
    (savingsWeek === 3 ? alloc.savings : 0) -
    (surpriseWeek === 3 ? surpriseAmount : 0);

  // Week 4 (Days 22-28): Phone/internet Day 24; Fun & outings in Week 4.
  const w4 =
    w3 -
    level.needs.phoneW4Cents -
    alloc.fun -
    (savingsWeek === 4 ? alloc.savings : 0) -
    (surpriseWeek === 4 ? surpriseAmount : 0);

  const weekBalances: readonly [number, number, number, number] = [w1, w2, w3, w4];
  const firstShortWeek: WeekNumber | null = w1 < 0 ? 1 : w2 < 0 ? 2 : w3 < 0 ? 3 : w4 < 0 ? 4 : null;

  if (remainingCents < 0) {
    return {
      requiredCents,
      totalPlannedCents,
      remainingCents,
      minSavingsCents,
      weekBalances,
      firstShortWeek,
      ok: false,
      reason: 'over-budget',
    };
  }
  if (firstShortWeek !== null) {
    return {
      requiredCents,
      totalPlannedCents,
      remainingCents,
      minSavingsCents,
      weekBalances,
      firstShortWeek,
      ok: false,
      reason: 'timing-short',
    };
  }
  if (alloc.savings < minSavingsCents) {
    return {
      requiredCents,
      totalPlannedCents,
      remainingCents,
      minSavingsCents,
      weekBalances,
      firstShortWeek,
      ok: false,
      reason: 'low-savings',
    };
  }
  return {
    requiredCents,
    totalPlannedCents,
    remainingCents,
    minSavingsCents,
    weekBalances,
    firstShortWeek,
    ok: true,
    reason: 'ok',
  };
}

/**
 * Generates a pure 4-week monthly cash-flow level (every value in multiples of $25 / 2,500 cents).
 * Two paychecks arrive on Day 1 (Week 1) and Day 15 (Week 3), while fixed bills land on specific days.
 * Timing matters as well as the monthly total: scheduling savings or heavy spending before Day 15
 * makes Week 2 dip below $0 even when total monthly income covers total spending.
 * - L1: Straightforward 4-week plan (move savings after Payday 2 or trim wants so every week stays >= $0).
 * - L2: Tighter wants margin and higher savings goal across the 4 weeks.
 * - L3: Adds a surprise bill landing on Day 13 (Week 2) or Day 19 (Week 3) in phase 2.
 * - L4: Larger surprise bill ($125-$150) with tighter early-month cushion.
 * - L5 (past): Tight take-home pay + surprise bill in Week 2 while protecting a $100 emergency floor.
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

  const rentCents = rng.pick([60_000, 65_000, 70_000]);
  const transitCents = rng.pick([7_500, 10_000]);
  const utilitiesCents = rng.pick([7_500, 10_000]);
  const groceriesW2Cents = rng.pick([12_500, 15_000]);
  const groceriesW3Cents = rng.pick([12_500, 15_000]);
  const phoneW4Cents = rng.pick([5_000, 7_500]);

  const needs: BudgetNeeds = {
    rentCents,
    utilitiesCents,
    groceriesW2Cents,
    groceriesW3Cents,
    transitCents,
    phoneW4Cents,
  };
  const totalNeedsCents =
    rentCents + transitCents + utilitiesCents + groceriesW2Cents + groceriesW3Cents + phoneW4Cents;

  let surprise: SurpriseBill | null = null;
  if (level >= 3) {
    const kind = rng.pick<SurpriseKind>(['tire', 'clinic', 'coat', 'phone']);
    const amountCents = level === 3 ? rng.pick([7_500, 10_000]) : level === 4 ? rng.pick([12_500, 15_000]) : 15_000;
    const minSavingsAfterCents = level === 5 ? 10_000 : 5_000;
    const week: WeekNumber = level === 5 ? 2 : rng.pick<WeekNumber>([2, 3]);
    const day = week === 2 ? 13 : 19;
    surprise = { kind, amountCents, day, week, minSavingsAfterCents };
  }

  // Paycheck 1 covers Week 1 + Week 2 fixed needs plus a modest early-month cushion
  // (guaranteed large enough for a Week 2 surprise bill once savings is moved past Day 15 and Week 2 wants are trimmed).
  const earlyNeeds = rentCents + transitCents + utilitiesCents + groceriesW2Cents;
  const earlySurpriseNeed = surprise !== null && surprise.week === 2 ? surprise.amountCents : 0;
  const earlyCushion = Math.max(7_500, earlySurpriseNeed + 2_500);
  const paycheck1Cents = earlyNeeds + earlyCushion;

  const extraMargin =
    level <= 2 ? rng.pick([47_500, 52_500, 57_500]) : level <= 4 ? rng.pick([45_000, 50_000]) : 42_500;
  const incomeCents = Math.max(
    totalNeedsCents + extraMargin,
    paycheck1Cents + groceriesW3Cents + phoneW4Cents + 25_000,
  );
  const paycheck2Cents = incomeCents - paycheck1Cents;

  const savingsGoalCents =
    level === 1 ? 15_000 : level === 2 ? 20_000 : level === 3 ? 17_500 : level === 4 ? 20_000 : 20_000;

  // Starting wants and Week 2 savings schedule intentionally create a real trade-off in both timing and total.
  const starting: BudgetAllocations = {
    savings: Math.max(5_000, savingsGoalCents - rng.pick([7_500, 10_000])),
    dining: rng.pick([15_000, 17_500, 20_000]),
    fun: rng.pick([12_500, 15_000]),
    gear: rng.pick([12_500, 15_000]),
  };

  return {
    difficulty: level,
    person,
    paycheck1Cents,
    paycheck2Cents,
    incomeCents,
    needs,
    totalNeedsCents,
    savingsGoalCents,
    starting,
    startingSavingsWeek: 2,
    stepCents: STEP_CENTS,
    surprise,
  };
}

import { describe, expect, it } from 'vitest';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import {
  evaluateBudget,
  generateLevel,
  type BudgetAllocations,
  type MonthMoneyLevel,
  type SurpriseKind,
  type WeekNumber,
} from './level.ts';

const CONTENT = asContentBand('band-13-17');
const LOOK = asLookBand('band-13-17');

/**
 * Hand-constructed 4-week budget so every cent of weekly cash flow can be verified by hand:
 * - Paychecks: Day 1 = $1,100 (110,000), Day 15 = $900 (90,000) -> Total income = $2,000 (200,000)
 * - Fixed needs:
 *   W1: Rent $650 + Transit $100 = $750
 *   W2: Utilities $100 + Groceries $150 = $250 (W1+W2 fixed = $1,000 -> $100 left before Day 15)
 *   W3: Groceries $150
 *   W4: Phone $50
 *   Total fixed needs = $1,200 (120,000)
 * - Savings goal: $200 (20,000)
 * - Surprise bill: Day 13 (Week 2) $75 (7,500), min savings after = $100 (10,000)
 */
function makeHandWorkedLevel(surpriseWeek: WeekNumber | null = 2): MonthMoneyLevel {
  return {
    difficulty: 3,
    person: {
      id: 'jordan',
      name: 'Jordan Patel',
      address: '142 Elm Lane, Cedar Creek, WB',
      email: 'jordan.patel@westbrook.example',
    },
    paycheck1Cents: 110_000,
    paycheck2Cents: 90_000,
    incomeCents: 200_000,
    needs: {
      rentCents: 65_000,
      transitCents: 10_000,
      utilitiesCents: 10_000,
      groceriesW2Cents: 15_000,
      groceriesW3Cents: 15_000,
      phoneW4Cents: 5_000,
    },
    totalNeedsCents: 120_000,
    savingsGoalCents: 20_000,
    starting: { savings: 10_000, dining: 15_000, fun: 15_000, gear: 15_000 },
    startingSavingsWeek: 2,
    stepCents: 2_500,
    surprise:
      surpriseWeek === null
        ? null
        : {
            kind: 'tire',
            amountCents: 7_500,
            day: surpriseWeek === 2 ? 13 : 19,
            week: surpriseWeek,
            minSavingsAfterCents: 10_000,
          },
  };
}

function allowedMargins(difficulty: number): readonly number[] {
  if (difficulty <= 2) return [47_500, 52_500, 57_500];
  if (difficulty <= 4) return [45_000, 50_000];
  return [42_500];
}

function allowedSurpriseAmounts(difficulty: number): readonly number[] {
  if (difficulty === 3) return [7_500, 10_000];
  if (difficulty === 4) return [12_500, 15_000];
  return [15_000];
}

describe('a-month-of-money evaluateBudget', () => {
  it('computes exact weekly running balances and totals by hand (default savings week 3)', () => {
    const level = makeHandWorkedLevel(2);
    const alloc: BudgetAllocations = { savings: 20_000, dining: 7_500, gear: 12_500, fun: 15_000 };
    // Without surprise:
    // Required = $1,200; Flex = $200 + $75 + $125 + $150 = $550; Total planned = $1,750; Remaining = $250
    // W1: $1,100 - $650 - $100 = $350 (35,000)
    // W2: $350 - $100 - $150 - $75 (dining) = $25 (2,500)
    // W3: $25 + $900 - $150 - $125 (gear) - $200 (savings) = $450 (45,000)
    // W4: $450 - $50 - $150 (fun) = $250 (25,000)
    const res = evaluateBudget(level, alloc, false);
    expect(res).toEqual({
      requiredCents: 120_000,
      totalPlannedCents: 175_000,
      remainingCents: 25_000,
      minSavingsCents: 20_000,
      weekBalances: [35_000, 2_500, 45_000, 25_000],
      firstShortWeek: null,
      ok: true,
      reason: 'ok',
    });
  });

  it('places savings in whichever week (1, 2, 3, or 4) the learner picks', () => {
    const level = makeHandWorkedLevel(null);
    const alloc: BudgetAllocations = { savings: 20_000, dining: 5_000, gear: 10_000, fun: 15_000 };

    // Savings in Week 1: W1 drops by $200 ($350 -> $150), W2 drops below $0 ($150 - $250 - $50 = -$150)
    // W3: -$150 + $900 - $150 - $100 = $500, W4: $500 - $50 - $150 = $300
    const w1 = evaluateBudget(level, alloc, false, 1);
    expect(w1.weekBalances).toEqual([15_000, -15_000, 50_000, 30_000]);
    expect(w1.firstShortWeek).toBe(2);
    expect(w1.ok).toBe(false);
    expect(w1.reason).toBe('timing-short');

    // Savings in Week 2: W1 = $350, W2 = $350 - $250 - $50 - $200 = -$150, W3 = $500, W4 = $300
    const w2 = evaluateBudget(level, alloc, false, 2);
    expect(w2.weekBalances).toEqual([35_000, -15_000, 50_000, 30_000]);
    expect(w2.firstShortWeek).toBe(2);
    expect(w2.reason).toBe('timing-short');

    // Savings in Week 3: W1 = $350, W2 = $50, W3 = $50 + $900 - $150 - $100 - $200 = $500, W4 = $300
    const w3 = evaluateBudget(level, alloc, false, 3);
    expect(w3.weekBalances).toEqual([35_000, 5_000, 50_000, 30_000]);
    expect(w3.ok).toBe(true);
    expect(w3.reason).toBe('ok');

    // Savings in Week 4: W1 = $350, W2 = $50, W3 = $700, W4 = $700 - $50 - $150 - $200 = $300
    const w4 = evaluateBudget(level, alloc, false, 4);
    expect(w4.weekBalances).toEqual([35_000, 5_000, 70_000, 30_000]);
    expect(w4.ok).toBe(true);
    expect(w4.reason).toBe('ok');
  });

  it('applies a surprise bill only when withSurprise is true and in the bill week (1, 2, 3, or 4)', () => {
    const alloc: BudgetAllocations = { savings: 10_000, dining: 2_500, gear: 10_000, fun: 10_000 };

    // When level.surprise is null, withSurprise=true changes nothing and keeps the base savings goal.
    const noSurprise = evaluateBudget(makeHandWorkedLevel(null), alloc, true, 3);
    expect(noSurprise.requiredCents).toBe(120_000);
    expect(noSurprise.minSavingsCents).toBe(20_000);
    expect(noSurprise.ok).toBe(false);
    expect(noSurprise.reason).toBe('low-savings');

    // Week 1 surprise ($75): W1 = $350 - $75 = $275; W2 = $275 - $250 - $25 = $0 (exact zero stays ok)
    const surW1 = evaluateBudget(makeHandWorkedLevel(1), alloc, true, 3);
    expect(surW1.requiredCents).toBe(127_500);
    expect(surW1.minSavingsCents).toBe(10_000);
    expect(surW1.weekBalances).toEqual([27_500, 0, 55_000, 40_000]);
    expect(surW1.firstShortWeek).toBeNull();
    expect(surW1.ok).toBe(true);
    expect(surW1.reason).toBe('ok');

    // Week 2 surprise ($75): W1 = $350; W2 = $350 - $250 - $25 - $75 = $0
    const surW2 = evaluateBudget(makeHandWorkedLevel(2), alloc, true, 3);
    expect(surW2.weekBalances).toEqual([35_000, 0, 55_000, 40_000]);
    expect(surW2.ok).toBe(true);

    // Week 3 surprise ($75): W1 = $350, W2 = $75, W3 = $75 + $900 - $150 - $100 - $100 - $75 = $550, W4 = $400
    const surW3 = evaluateBudget(makeHandWorkedLevel(3), alloc, true, 3);
    expect(surW3.weekBalances).toEqual([35_000, 7_500, 55_000, 40_000]);
    expect(surW3.ok).toBe(true);

    // Week 4 surprise ($75): W1 = $350, W2 = $75, W3 = $625, W4 = $625 - $50 - $100 - $75 = $400
    const surW4 = evaluateBudget(makeHandWorkedLevel(4), alloc, true, 3);
    expect(surW4.weekBalances).toEqual([35_000, 7_500, 62_500, 40_000]);
    expect(surW4.ok).toBe(true);
  });

  it('enforces exact zero boundaries and reports over-budget, timing-short (weeks 1-4), and low-savings in order', () => {
    const level = makeHandWorkedLevel(null);

    // Exact $0 month-end remaining and exact savings goal is accepted.
    const exactZero = evaluateBudget(level, { savings: 20_000, dining: 10_000, gear: 40_000, fun: 10_000 }, false, 3);
    expect(exactZero.remainingCents).toBe(0);
    expect(exactZero.weekBalances).toEqual([35_000, 0, 15_000, 0]);
    expect(exactZero.firstShortWeek).toBeNull();
    expect(exactZero.ok).toBe(true);
    expect(exactZero.reason).toBe('ok');

    // Exact $0 at end of Week 1 is not flagged as short.
    const zeroW1 = evaluateBudget(level, { savings: 35_000, dining: 0, gear: 0, fun: 0 }, false, 1);
    expect(zeroW1.weekBalances[0]).toBe(0);
    expect(zeroW1.firstShortWeek).toBe(2);

    // Week 1 negative flags firstShortWeek = 1.
    const shortW1 = evaluateBudget(level, { savings: 37_500, dining: 0, gear: 0, fun: 0 }, false, 1);
    expect(shortW1.weekBalances[0]).toBe(-2_500);
    expect(shortW1.firstShortWeek).toBe(1);
    expect(shortW1.ok).toBe(false);
    expect(shortW1.reason).toBe('timing-short');

    // Week 3 exact $0 is not short; Week 4 negative flags firstShortWeek = 4 and over-budget.
    const zeroW3ShortW4 = evaluateBudget(level, { savings: 20_000, dining: 10_000, gear: 55_000, fun: 0 }, false, 3);
    expect(zeroW3ShortW4.weekBalances).toEqual([35_000, 0, 0, -5_000]);
    expect(zeroW3ShortW4.remainingCents).toBe(-5_000);
    expect(zeroW3ShortW4.firstShortWeek).toBe(4);
    expect(zeroW3ShortW4.ok).toBe(false);
    expect(zeroW3ShortW4.reason).toBe('over-budget');

    // Week 3 negative flags firstShortWeek = 3.
    const shortW3 = evaluateBudget(level, { savings: 20_000, dining: 10_000, gear: 60_000, fun: 0 }, false, 3);
    expect(shortW3.weekBalances).toEqual([35_000, 0, -5_000, -10_000]);
    expect(shortW3.firstShortWeek).toBe(3);
    expect(shortW3.ok).toBe(false);
    expect(shortW3.reason).toBe('over-budget');

    // Low savings when every week and total are covered: savings $175 < $200 goal -> low-savings.
    const lowSav = evaluateBudget(level, { savings: 17_500, dining: 5_000, gear: 10_000, fun: 10_000 }, false, 3);
    expect(lowSav.remainingCents).toBe(37_500);
    expect(lowSav.firstShortWeek).toBeNull();
    expect(lowSav.minSavingsCents).toBe(20_000);
    expect(lowSav.ok).toBe(false);
    expect(lowSav.reason).toBe('low-savings');

    // Priority: over-budget beats timing-short and low-savings; timing-short beats low-savings.
    const overAndLow = evaluateBudget(level, { savings: 0, dining: 20_000, gear: 40_000, fun: 40_000 }, false, 2);
    expect(overAndLow.reason).toBe('over-budget');
    const timingAndLow = evaluateBudget(level, { savings: 15_000, dining: 0, gear: 0, fun: 0 }, false, 2);
    expect(timingAndLow.reason).toBe('timing-short');
  });
});

describe('a-month-of-money level generator', () => {
  it('generates solvable 4-week base plans on levels 1 and 2 where both timing and totals matter', () => {
    let sawStartingSavingsAboveFloor = false;

    for (const difficulty of [1, 2]) {
      for (let seed = 1; seed <= 50; seed += 1) {
        const level = generateLevel(seed, difficulty, CONTENT, LOOK);
        const { needs } = level;

        const sumNeeds =
          needs.rentCents +
          needs.transitCents +
          needs.utilitiesCents +
          needs.groceriesW2Cents +
          needs.groceriesW3Cents +
          needs.phoneW4Cents;
        expect(level.totalNeedsCents, `L${String(difficulty)} seed ${String(seed)} totalNeedsCents`).toBe(sumNeeds);
        expect(level.paycheck1Cents + level.paycheck2Cents).toBe(level.incomeCents);
        expect(level.stepCents).toBe(2_500);
        expect(level.incomeCents % level.stepCents).toBe(0);
        expect(level.startingSavingsWeek).toBe(2);
        expect(level.surprise).toBeNull();
        expect(level.savingsGoalCents).toBe(difficulty === 1 ? 15_000 : 20_000);

        expect(level.starting.savings).toBeGreaterThanOrEqual(5_000);
        expect(level.starting.savings).toBeLessThan(level.savingsGoalCents);
        if (level.starting.savings > 5_000) sawStartingSavingsAboveFloor = true;
        expect(evaluateBudget(level, level.starting, false, level.startingSavingsWeek).ok).toBe(false);

        const earlyNeeds = needs.rentCents + needs.transitCents + needs.utilitiesCents + needs.groceriesW2Cents;
        expect(level.paycheck1Cents - earlyNeeds, `L${String(difficulty)} seed ${String(seed)} early cushion`).toBe(
          7_500,
        );
        expect(allowedMargins(difficulty)).toContain(level.incomeCents - level.totalNeedsCents);

        const leftover = level.incomeCents - level.totalNeedsCents - level.savingsGoalCents;
        const solved: BudgetAllocations = { savings: level.savingsGoalCents, dining: 0, fun: leftover, gear: 0 };
        const phase1 = evaluateBudget(level, solved, false, 3);
        expect(phase1.ok, `L${String(difficulty)} seed ${String(seed)} phase 1 solvable`).toBe(true);
        expect(phase1.reason).toBe('ok');
        expect(phase1.firstShortWeek).toBeNull();

        const badTiming = evaluateBudget(level, solved, false, 2);
        expect(badTiming.ok).toBe(false);
        expect(badTiming.reason).toBe('timing-short');
        expect(badTiming.firstShortWeek).toBe(2);
      }
    }

    expect(sawStartingSavingsAboveFloor).toBe(true);
  });

  it('generates solvable two-phase surprise-bill plans on levels 3 to 5 with scaled cushions and savings floors', () => {
    const seenSurpriseKinds = new Set<SurpriseKind>();
    const seenWeeksByLevel = new Map<number, Set<WeekNumber>>([
      [3, new Set()],
      [4, new Set()],
      [5, new Set()],
    ]);
    const seenL4SurpriseAmounts = new Set<number>();

    for (const difficulty of [3, 4, 5]) {
      for (let seed = 1; seed <= 50; seed += 1) {
        const level = generateLevel(seed, difficulty, CONTENT, LOOK);
        const { needs } = level;

        const sumNeeds =
          needs.rentCents +
          needs.transitCents +
          needs.utilitiesCents +
          needs.groceriesW2Cents +
          needs.groceriesW3Cents +
          needs.phoneW4Cents;
        expect(level.totalNeedsCents, `L${String(difficulty)} seed ${String(seed)} totalNeedsCents`).toBe(sumNeeds);
        expect(level.paycheck1Cents + level.paycheck2Cents).toBe(level.incomeCents);
        expect(level.savingsGoalCents).toBe(difficulty === 3 ? 17_500 : 20_000);
        expect(level.starting.savings).toBeGreaterThanOrEqual(5_000);
        expect(level.starting.savings).toBeLessThan(level.savingsGoalCents);
        expect(evaluateBudget(level, level.starting, false, level.startingSavingsWeek).ok).toBe(false);
        expect(allowedMargins(difficulty)).toContain(level.incomeCents - level.totalNeedsCents);

        expect(level.surprise, `L${String(difficulty)} seed ${String(seed)} has surprise`).not.toBeNull();
        if (level.surprise === null) throw new Error(`L${String(difficulty)} seed ${String(seed)} missing surprise`);
        const { surprise } = level;
        expect(['tire', 'clinic', 'coat', 'phone']).toContain(surprise.kind);
        seenSurpriseKinds.add(surprise.kind);
        expect(allowedSurpriseAmounts(difficulty)).toContain(surprise.amountCents);
        expect(surprise.minSavingsAfterCents).toBe(difficulty === 5 ? 10_000 : 5_000);
        expect(difficulty === 5 ? [2] : [2, 3]).toContain(surprise.week);
        expect(surprise.day).toBe(surprise.week === 2 ? 13 : 19);
        seenWeeksByLevel.get(difficulty)?.add(surprise.week);
        if (difficulty === 4) seenL4SurpriseAmounts.add(surprise.amountCents);

        const earlyNeeds = needs.rentCents + needs.transitCents + needs.utilitiesCents + needs.groceriesW2Cents;
        const earlySurprise = surprise.week === 2 ? surprise.amountCents : 0;
        expect(level.paycheck1Cents - earlyNeeds, `L${String(difficulty)} seed ${String(seed)} early cushion`).toBe(
          Math.max(7_500, earlySurprise + 2_500),
        );

        const leftover1 = level.incomeCents - level.totalNeedsCents - level.savingsGoalCents;
        const phase1 = evaluateBudget(
          level,
          { savings: level.savingsGoalCents, dining: 0, fun: leftover1, gear: 0 },
          false,
          3,
        );
        expect(phase1.ok, `L${String(difficulty)} seed ${String(seed)} phase 1 solvable`).toBe(true);

        const leftover2 =
          level.incomeCents - level.totalNeedsCents - surprise.amountCents - surprise.minSavingsAfterCents;
        expect(leftover2).toBeGreaterThanOrEqual(level.stepCents * 2);
        const phase2 = evaluateBudget(
          level,
          { savings: surprise.minSavingsAfterCents, dining: 0, fun: leftover2, gear: 0 },
          true,
          3,
        );
        expect(phase2.ok, `L${String(difficulty)} seed ${String(seed)} phase 2 solvable`).toBe(true);
        expect(phase2.weekBalances.every((b) => b >= 0)).toBe(true);
      }
    }

    expect(seenSurpriseKinds).toEqual(new Set<SurpriseKind>(['tire', 'clinic', 'coat', 'phone']));
    expect(seenWeeksByLevel.get(3)).toEqual(new Set<WeekNumber>([2, 3]));
    expect(seenWeeksByLevel.get(4)).toEqual(new Set<WeekNumber>([2, 3]));
    expect(seenWeeksByLevel.get(5)).toEqual(new Set<WeekNumber>([2]));
    expect(seenL4SurpriseAmounts).toEqual(new Set([12_500, 15_000]));
  });

  it('clamps difficulty, stays deterministic per seed, and varies across seeds', () => {
    expect(generateLevel(8, 0, CONTENT, LOOK)).toEqual(generateLevel(8, 1, CONTENT, LOOK));
    expect(generateLevel(8, 9, CONTENT, LOOK)).toEqual(generateLevel(8, 5, CONTENT, LOOK));
    expect(generateLevel(8, 2.4, CONTENT, LOOK).difficulty).toBe(2);
    expect(generateLevel(8, 2.6, CONTENT, LOOK).difficulty).toBe(3);

    expect(generateLevel(15, 4, CONTENT, LOOK)).toEqual(generateLevel(15, 4, CONTENT, LOOK));
    const distinctPlans = new Set(
      Array.from({ length: 30 }, (_, i) => {
        const l = generateLevel(i + 1, 4, CONTENT, LOOK);
        return `${String(l.incomeCents)}:${String(l.totalNeedsCents)}:${l.surprise?.kind ?? 'none'}`;
      }),
    );
    expect(distinctPlans.size).toBeGreaterThan(10);
  });
});

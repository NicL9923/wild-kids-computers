import { describe, expect, it, vi } from 'vitest';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { generateLevel, type LeaseClauseId, type RentLevel, type UnitId } from './level.ts';

const CONTENT = asContentBand('band-13-17');
const LOOK = asLookBand('band-13-17');

const KNOWN_SAFE_CLAUSES = new Set<LeaseClauseId>([
  'safe-notice',
  'safe-deposit',
  'safe-repairs',
  'safe-rent-date',
  'safe-walkthrough',
]);
const CORE_RISKY_CLAUSES = new Set<LeaseClauseId>(['risky-no-deposit', 'risky-enter-anytime', 'risky-all-repairs']);
const SUBTLE_RISKY_CLAUSES = new Set<LeaseClauseId>(['risky-auto-renew', 'risky-wire-sight-unseen']);
const ALL_RISKY_CLAUSES = new Set<LeaseClauseId>([...CORE_RISKY_CLAUSES, ...SUBTLE_RISKY_CLAUSES]);

const UNIT_RENT_RANGES: Readonly<Record<UnitId, readonly number[]>> = {
  pine: [65_000, 70_000],
  elm: [85_000, 95_000],
  oak: [105_000, 115_000],
};

function expectedRiskyPool(difficulty: number): ReadonlySet<LeaseClauseId> {
  if (difficulty <= 2) return CORE_RISKY_CLAUSES;
  if (difficulty === 5) return SUBTLE_RISKY_CLAUSES;
  return ALL_RISKY_CLAUSES;
}

function expectedMode(difficulty: number): RentLevel['mode'] {
  if (difficulty === 1) return 'clause-only';
  if (difficulty === 2) return 'move-in-only';
  if (difficulty === 4) return 'monthly-and-clause';
  return 'move-in-and-clause';
}

describe('rent-a-place level generator', () => {
  it('computes exact hand-checked totals for a move-in round and a monthly-cost round', () => {
    // Seed 1, L2 (move-in-only): lease rows sum to upfront move-in cash (rent + deposit + key fee, no utilities).
    const l2 = generateLevel(1, 2, CONTENT, LOOK);
    expect(l2.mode).toBe('move-in-only');
    expect(l2.unit).toBe('oak');
    expect(l2.monthlyRentCents).toBe(105_000); // $1,050
    expect(l2.securityDepositCents).toBe(52_500); // $525 (half-month deposit)
    expect(l2.keyFeeCents).toBe(7_500); // $75
    expect(l2.utilitiesCents).toBe(16_000); // $160 (excluded from move-in cash)
    // $1,050 + $525 + $75 = $1,650 (165,000 cents)
    expect(l2.costAnswerCents).toBe(165_000);
    // Plausible learner mistakes: forgot key fee ($1,575), forgot deposit ($1,125), doubled rent + utilities ($2,260).
    expect([...l2.costChoices].toSorted((a, b) => a - b)).toEqual([112_500, 157_500, 165_000, 226_000]);

    // Seed 1, L4 (monthly-and-clause): monthly cost is rent + utilities (no deposit or key fee).
    const l4 = generateLevel(1, 4, CONTENT, LOOK);
    expect(l4.mode).toBe('monthly-and-clause');
    expect(l4.unit).toBe('oak');
    expect(l4.monthlyRentCents).toBe(105_000); // $1,050
    expect(l4.securityDepositCents).toBe(105_000); // $1,050 (full-month deposit at L4+)
    expect(l4.keyFeeCents).toBe(5_000); // $50 (one-time, excluded from monthly cost)
    expect(l4.utilitiesCents).toBe(16_000); // $160
    // $1,050 + $160 = $1,210 (121,000 cents)
    expect(l4.costAnswerCents).toBe(121_000);
    // Plausible learner mistakes: forgot utilities ($1,050), added key fee ($1,260), used move-in total ($2,150).
    expect([...l4.costChoices].toSorted((a, b) => a - b)).toEqual([105_000, 121_000, 126_000, 215_000]);
  });

  it('generates valid lease clauses and progressive red-flag pools across levels 1 to 5', async () => {
    vi.resetModules();
    const { generateLevel: freshGenerateLevel } = await import('./level.ts');
    const seenSafe = new Set<LeaseClauseId>();
    const seenRiskyByLevel = new Map<number, Set<LeaseClauseId>>();

    for (let difficulty = 1; difficulty <= 5; difficulty += 1) {
      const levelRisky = new Set<LeaseClauseId>();
      seenRiskyByLevel.set(difficulty, levelRisky);
      const allowedRisky = expectedRiskyPool(difficulty);

      for (let seed = 1; seed <= 60; seed += 1) {
        const level = freshGenerateLevel(seed, difficulty, CONTENT, LOOK);
        expect(level.clauses, `seed ${String(seed)} L${String(difficulty)} must show 4 clauses`).toHaveLength(4);
        expect(
          new Set(level.clauses).size,
          `seed ${String(seed)} L${String(difficulty)} clauses must be distinct`,
        ).toBe(4);

        const riskyInList = level.clauses.filter((c) => ALL_RISKY_CLAUSES.has(c));
        const safeInList = level.clauses.filter((c) => KNOWN_SAFE_CLAUSES.has(c));
        expect(
          riskyInList,
          `seed ${String(seed)} L${String(difficulty)} must contain exactly the target risky clause`,
        ).toEqual([level.riskyClause]);
        expect(
          safeInList,
          `seed ${String(seed)} L${String(difficulty)} must contain 3 known safe clauses`,
        ).toHaveLength(3);
        expect(
          allowedRisky.has(level.riskyClause),
          `L${String(difficulty)} seed ${String(seed)} risky clause must match level pool`,
        ).toBe(true);

        for (const safe of safeInList) seenSafe.add(safe);
        levelRisky.add(level.riskyClause);
      }
    }

    expect(seenSafe).toEqual(KNOWN_SAFE_CLAUSES);
    expect(seenRiskyByLevel.get(1)).toEqual(CORE_RISKY_CLAUSES);
    expect(seenRiskyByLevel.get(2)).toEqual(CORE_RISKY_CLAUSES);
    expect(seenRiskyByLevel.get(3)).toEqual(ALL_RISKY_CLAUSES);
    expect(seenRiskyByLevel.get(4)).toEqual(ALL_RISKY_CLAUSES);
    expect(seenRiskyByLevel.get(5)).toEqual(SUBTLE_RISKY_CLAUSES);
  });

  it('matches unit pricing, deposits, fees, totals, and mistake distractors across levels and seeds', () => {
    const seenUnits = new Set<UnitId>();
    const halfDepositSeenByLevel = new Map<number, boolean>();

    for (let difficulty = 1; difficulty <= 5; difficulty += 1) {
      let sawHalfDeposit = false;

      for (let seed = 1; seed <= 60; seed += 1) {
        const level = generateLevel(seed, difficulty, CONTENT, LOOK);
        seenUnits.add(level.unit);

        // Rent must fit the chosen unit type (shared pine < studio elm < 1-bed oak).
        expect(
          UNIT_RENT_RANGES[level.unit],
          `seed ${String(seed)} L${String(difficulty)} unit ${level.unit} rent`,
        ).toContain(level.monthlyRentCents);

        // Security deposit is half or full rent on L1-L3, and always a full month on L4-L5.
        const allowedDeposits =
          difficulty >= 4 ? [level.monthlyRentCents] : [level.monthlyRentCents, level.monthlyRentCents / 2];
        expect(allowedDeposits, `L${String(difficulty)} seed ${String(seed)} deposit`).toContain(
          level.securityDepositCents,
        );
        if (level.securityDepositCents === level.monthlyRentCents / 2) sawHalfDeposit = true;

        expect(level.mode, `L${String(difficulty)} seed ${String(seed)} mode`).toBe(expectedMode(difficulty));

        const allowedKeyFees = difficulty === 1 ? [0] : [3_500, 5_000, 7_500];
        expect(allowedKeyFees, `L${String(difficulty)} seed ${String(seed)} key fee`).toContain(level.keyFeeCents);

        const moveIn = level.monthlyRentCents + level.securityDepositCents + level.keyFeeCents;
        const monthly = level.monthlyRentCents + level.utilitiesCents;
        const expectedAnswer = difficulty === 1 ? null : difficulty === 4 ? monthly : moveIn;
        expect(level.costAnswerCents, `L${String(difficulty)} seed ${String(seed)} cost answer`).toBe(expectedAnswer);

        const expectedChoicesSorted =
          difficulty === 1
            ? []
            : difficulty === 4
              ? [level.monthlyRentCents, monthly, monthly + level.keyFeeCents, moveIn].toSorted((a, b) => a - b)
              : [
                  level.monthlyRentCents + level.keyFeeCents,
                  level.monthlyRentCents + level.securityDepositCents,
                  moveIn,
                  level.monthlyRentCents * 2 + level.utilitiesCents,
                ].toSorted((a, b) => a - b);
        expect(
          [...level.costChoices].toSorted((a, b) => a - b),
          `L${String(difficulty)} seed ${String(seed)} cost choices`,
        ).toEqual(expectedChoicesSorted);
      }

      halfDepositSeenByLevel.set(difficulty, sawHalfDeposit);
    }

    expect(seenUnits).toEqual(new Set<UnitId>(['elm', 'oak', 'pine']));
    expect(halfDepositSeenByLevel.get(1)).toBe(true);
    expect(halfDepositSeenByLevel.get(2)).toBe(true);
    expect(halfDepositSeenByLevel.get(3)).toBe(true);
  });

  it('clamps out-of-range difficulties, stays deterministic per seed, and varies across seeds', () => {
    expect(generateLevel(7, 0, CONTENT, LOOK)).toEqual(generateLevel(7, 1, CONTENT, LOOK));
    expect(generateLevel(7, 9, CONTENT, LOOK)).toEqual(generateLevel(7, 5, CONTENT, LOOK));
    expect(generateLevel(7, 2.4, CONTENT, LOOK).difficulty).toBe(2);
    expect(generateLevel(7, 2.6, CONTENT, LOOK).difficulty).toBe(3);

    expect(generateLevel(19, 3, CONTENT, LOOK)).toEqual(generateLevel(19, 3, CONTENT, LOOK));
    const distinctAnswers = new Set(
      Array.from({ length: 30 }, (_, i) => generateLevel(i + 1, 3, CONTENT, LOOK).costAnswerCents),
    );
    expect(distinctAnswers.size).toBeGreaterThan(5);
  });
});

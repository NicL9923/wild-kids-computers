import { describe, expect, it } from 'vitest';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { generateLevel } from './level.ts';

const CONTENT = asContentBand('band-13-17');
const LOOK = asLookBand('band-13-17');

const LOW_GROSS_WAGES = [1_800_000, 2_000_000, 2_200_000, 2_400_000, 2_500_000] as const;
const HIGH_GROSS_WAGES = [3_000_000, 3_200_000, 3_400_000, 3_600_000, 3_800_000] as const;

/**
 * Hand-derived Cedar Creek tax table from the published rules on Form CC-1040:
 *   Standard deduction = $14,000
 *   10% on taxable income up to $12,000 (max $1,200)
 *   15% on taxable income from $12,000 to $45,000
 */
const HAND_TAX_TABLE: Readonly<Record<number, { readonly taxable: number; readonly owed: number }>> = {
  1_800_000: { taxable: 400_000, owed: 40_000 }, // $4,000 * 10% = $400
  2_000_000: { taxable: 600_000, owed: 60_000 }, // $6,000 * 10% = $600
  2_200_000: { taxable: 800_000, owed: 80_000 }, // $8,000 * 10% = $800
  2_400_000: { taxable: 1_000_000, owed: 100_000 }, // $10,000 * 10% = $1,000
  2_500_000: { taxable: 1_100_000, owed: 110_000 }, // $11,000 * 10% = $1,100
  3_000_000: { taxable: 1_600_000, owed: 180_000 }, // $1,200 + $4,000 * 15% ($600) = $1,800
  3_200_000: { taxable: 1_800_000, owed: 210_000 }, // $1,200 + $6,000 * 15% ($900) = $2,100
  3_400_000: { taxable: 2_000_000, owed: 240_000 }, // $1,200 + $8,000 * 15% ($1,200) = $2,400
  3_600_000: { taxable: 2_200_000, owed: 270_000 }, // $1,200 + $10,000 * 15% ($1,500) = $2,700
  3_800_000: { taxable: 2_400_000, owed: 300_000 }, // $1,200 + $12,000 * 15% ($1,800) = $3,000
};

describe('a-pretend-tax-form level generator', () => {
  it('returns the same level for the same seed and clamps difficulty to 1..5', () => {
    for (const difficulty of [1, 2, 3, 4, 5]) {
      expect(generateLevel(19, difficulty, CONTENT, LOOK)).toEqual(generateLevel(19, difficulty, CONTENT, LOOK));
    }
    expect(generateLevel(3, 0, CONTENT, LOOK).difficulty).toBe(1);
    expect(generateLevel(3, -5, CONTENT, LOOK).difficulty).toBe(1);
    expect(generateLevel(3, 1.4, CONTENT, LOOK).difficulty).toBe(1);
    expect(generateLevel(3, 1.6, CONTENT, LOOK).difficulty).toBe(2);
    expect(generateLevel(3, 6, CONTENT, LOOK).difficulty).toBe(5);
    expect(generateLevel(3, 30, CONTENT, LOOK).difficulty).toBe(5);
  });

  it('matches hand-calculated progressive tax, two-job splits, and distractors across levels 1 to 5', () => {
    const lowWagesSeen = new Set<number>();
    const highWagesSeen = new Set<number>();
    const peopleSeen = new Set<string>();
    const employersSeen = new Set<string>();
    const outcomesByLevel: Record<number, Set<string>> = {
      1: new Set(),
      2: new Set(),
      3: new Set(),
      4: new Set(),
      5: new Set(),
    };
    const altDiffOffsetsSeen = new Set<number>();
    const step2OrdersSeen = new Set<string>();
    let sawWithholdingFloor = false;
    let sawL5SplitCollision = false;

    for (let difficulty = 1; difficulty <= 5; difficulty += 1) {
      const twoJobs = difficulty >= 4;
      const secondBracket = difficulty === 3 || difficulty === 5;

      for (let seed = 1; seed <= 100; seed += 1) {
        const level = generateLevel(seed, difficulty, CONTENT, LOOK);
        expect(level.difficulty).toBe(difficulty);
        peopleSeen.add(level.person.id);

        const gross = level.taxReturn.grossWagesCents;
        const expected = HAND_TAX_TABLE[gross];
        expect(expected, `unexpected gross wages ${String(gross)}`).toBeDefined();
        if (expected === undefined) throw new Error('Unreachable');

        const allowedWages = secondBracket ? HIGH_GROSS_WAGES : LOW_GROSS_WAGES;
        expect(allowedWages).toContain(gross);
        expect(level.taxReturn.bracketSlices).toHaveLength(secondBracket ? 2 : 1);
        if (secondBracket) highWagesSeen.add(gross);
        else lowWagesSeen.add(gross);

        // Exact hand-verified deduction, taxable income, and progressive tax owed.
        expect(level.taxReturn.standardDeductionCents).toBe(1_400_000);
        expect(level.taxReturn.taxableIncomeCents).toBe(expected.taxable);
        expect(level.taxReturn.taxOwedCents).toBe(expected.owed);

        // Wage slip counts, employer distinctness, 60/40 split rounding, and exact sums.
        expect(level.slips).toHaveLength(twoJobs ? 2 : 1);
        for (const slip of level.slips) {
          employersSeen.add(slip.employer.id);
          expect(slip.wagesCents).toBeGreaterThan(0);
          expect(slip.withheldCents).toBeGreaterThan(0);
        }
        const sumWages = level.slips.reduce((acc, s) => acc + s.wagesCents, 0);
        const sumWithheld = level.slips.reduce((acc, s) => acc + s.withheldCents, 0);
        expect(sumWages).toBe(gross);
        expect(sumWithheld).toBe(level.taxReturn.taxWithheldCents);

        const firstSlip = level.slips[0];
        const secondSlip = level.slips[1];
        const expectedFirstWages = twoJobs ? Math.round((gross * 0.6) / 100_000) * 100_000 : gross;
        const expectedFirstWithheld = twoJobs
          ? Math.round((level.taxReturn.taxWithheldCents * 0.6) / 5_000) * 5_000
          : level.taxReturn.taxWithheldCents;
        expect(firstSlip?.wagesCents).toBe(expectedFirstWages);
        expect(firstSlip?.withheldCents).toBe(expectedFirstWithheld);
        expect(secondSlip === undefined || firstSlip?.employer.id !== secondSlip.employer.id).toBe(true);

        // Withholding and outcome rules.
        expect(level.taxReturn.taxWithheldCents).toBeGreaterThanOrEqual(10_000);
        expect(level.taxReturn.refundOrBalanceCents).toBe(level.taxReturn.taxWithheldCents - expected.owed);
        expect(level.taxReturn.outcome).not.toBe('even');
        outcomesByLevel[difficulty]?.add(level.taxReturn.outcome);

        const actualDiff = Math.abs(level.taxReturn.refundOrBalanceCents);
        expect([15_000, 20_000, 25_000, 30_000, 35_000]).toContain(actualDiff);
        if (level.taxReturn.outcome === 'owe' && gross === 1_800_000 && level.taxReturn.taxWithheldCents === 10_000) {
          sawWithholdingFloor = true;
        }

        // Step 1: taxable income (1 job) or combine wages (2 jobs) with realistic mistake distractors.
        expect(level.step1Mode).toBe(twoJobs ? 'combine-wages' : 'taxable-income');
        expect(level.step1AnswerCents).toBe(twoJobs ? gross : expected.taxable);
        expect(level.step1Choices).toHaveLength(4);
        expect(new Set(level.step1Choices).size).toBe(4);
        for (const c of level.step1Choices) {
          expect(c).toBeGreaterThan(0);
        }

        const expectedStep1Set = twoJobs
          ? expectedFirstWages === expected.taxable
            ? [gross, expectedFirstWages, gross + 200_000, gross - 100_000]
            : [gross, expectedFirstWages, expected.taxable, gross + 200_000]
          : [expected.taxable, gross, 1_400_000, expected.taxable + 200_000];
        if (twoJobs && expectedFirstWages === expected.taxable) sawL5SplitCollision = true;
        expect([...level.step1Choices].toSorted((a, b) => a - b)).toEqual(
          [...expectedStep1Set].toSorted((a, b) => a - b),
        );

        // Step 2: 2x2 grid of {refund, owe} x {actualDiff, actualDiff + $100 or $150}.
        expect(level.step2Choices).toHaveLength(4);
        expect(new Set(level.step2Choices.map((c) => c.id)).size).toBe(4);
        const actualKind = level.taxReturn.outcome === 'owe' ? 'owe' : 'refund';
        const oppositeKind = actualKind === 'refund' ? 'owe' : 'refund';
        expect(level.step2AnswerId).toBe(`${actualKind}-${String(actualDiff)}`);

        const rightChoice = level.step2Choices.find((c) => c.id === level.step2AnswerId);
        expect(rightChoice).toEqual({ id: level.step2AnswerId, kind: actualKind, amountCents: actualDiff });

        // Wrong-direction mistake with the exact difference must always be offered.
        expect(level.step2Choices).toContainEqual({
          id: `${oppositeKind}-${String(actualDiff)}`,
          kind: oppositeKind,
          amountCents: actualDiff,
        });

        // Wrong-amount choices share one altDiff = actualDiff + $100 or + $150 across both directions.
        const altChoices = level.step2Choices.filter((c) => c.amountCents !== actualDiff);
        expect(altChoices).toHaveLength(2);
        const altDiff = altChoices[0]?.amountCents ?? 0;
        expect([actualDiff + 10_000, actualDiff + 15_000]).toContain(altDiff);
        altDiffOffsetsSeen.add(altDiff - actualDiff);
        expect(altChoices).toContainEqual({
          id: `${actualKind}-${String(altDiff)}`,
          kind: actualKind,
          amountCents: altDiff,
        });
        expect(altChoices).toContainEqual({
          id: `${oppositeKind}-${String(altDiff)}`,
          kind: oppositeKind,
          amountCents: altDiff,
        });

        step2OrdersSeen.add(
          level.step2Choices.map((c) => c.kind[0] + (c.amountCents === actualDiff ? 'A' : 'B')).join(''),
        );
      }
    }

    expect(lowWagesSeen).toEqual(new Set(LOW_GROSS_WAGES));
    expect(highWagesSeen).toEqual(new Set(HIGH_GROSS_WAGES));
    expect(peopleSeen.size).toBeGreaterThanOrEqual(5);
    expect(employersSeen.size).toBeGreaterThanOrEqual(7);
    expect(outcomesByLevel[1]).toEqual(new Set(['refund']));
    expect(outcomesByLevel[2]).toEqual(new Set(['refund', 'owe']));
    expect(outcomesByLevel[3]).toEqual(new Set(['refund', 'owe']));
    expect(outcomesByLevel[4]).toEqual(new Set(['refund', 'owe']));
    expect(outcomesByLevel[5]).toEqual(new Set(['refund', 'owe']));
    expect(altDiffOffsetsSeen).toEqual(new Set([10_000, 15_000]));
    expect(step2OrdersSeen.size).toBeGreaterThanOrEqual(10);
    expect(sawWithholdingFloor).toBe(true);
    expect(sawL5SplitCollision).toBe(true);
  });
});

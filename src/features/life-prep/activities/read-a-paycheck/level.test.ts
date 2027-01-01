import { describe, expect, it, vi } from 'vitest';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { generateLevel, type PaycheckAsk, type PaycheckLevel } from './level.ts';

const CONTENT = asContentBand('band-13-17');
const LOOK = asLookBand('band-13-17');

function expectedNumericSpec(level: PaycheckLevel): {
  readonly answer: number;
  readonly expectedChoices: readonly number[];
} {
  const { actual } = level;
  switch (level.ask) {
    case 'gross': {
      const fourth =
        actual.overtimeHours > 0 ? actual.regularPayCents : actual.grossPayCents - actual.hourlyRateCents * 2;
      return {
        answer: actual.grossPayCents,
        expectedChoices: [
          actual.grossPayCents,
          actual.netPayCents,
          actual.grossPayCents + actual.totalDeductionsCents,
          fourth,
        ],
      };
    }
    case 'net':
      return {
        answer: actual.netPayCents,
        expectedChoices: [
          actual.netPayCents,
          actual.grossPayCents,
          actual.grossPayCents - actual.federalTaxCents,
          actual.grossPayCents + actual.totalDeductionsCents,
        ],
      };
    case 'deductions':
      return {
        answer: actual.totalDeductionsCents,
        expectedChoices: [
          actual.totalDeductionsCents,
          actual.federalTaxCents + actual.stateTaxCents,
          actual.totalDeductionsCents - actual.medicareCents,
          actual.netPayCents,
        ],
      };
    case 'overtime':
      return {
        answer: actual.overtimePayCents,
        expectedChoices: [
          actual.overtimePayCents,
          actual.overtimeHours * actual.hourlyRateCents,
          actual.overtimePayCents + actual.hourlyRateCents,
          actual.regularPayCents,
        ],
      };
    case 'slip':
      throw new Error('Unexpected slip ask on levels 1 to 3');
  }
}

function slipDifference(
  level: PaycheckLevel,
  deductionLines: number,
): { readonly actualDelta: number; readonly expectedAbs: number } {
  const stub = level.printed;
  switch (level.slipLine) {
    case 'regular':
      return {
        actualDelta: stub.regularPayCents - stub.regularHours * stub.hourlyRateCents,
        expectedAbs: stub.hourlyRateCents * 2,
      };
    case 'overtime':
      // Overtime slip pays 1x regular rate instead of 1.5x overtime rate.
      return {
        actualDelta: stub.overtimePayCents - stub.overtimeHours * stub.overtimeRateCents,
        expectedAbs: stub.overtimeHours * (stub.overtimeRateCents - stub.hourlyRateCents),
      };
    case 'deductions':
      return {
        actualDelta: stub.totalDeductionsCents - deductionLines,
        expectedAbs: 2_500,
      };
    case 'net':
      return {
        actualDelta: stub.netPayCents - (stub.grossPayCents - stub.totalDeductionsCents),
        expectedAbs: 4_000,
      };
    case null:
      throw new Error('Expected non-null slipLine on levels 4 and 5');
  }
}

describe('read-a-paycheck level generator', () => {
  it('computes exact hand-worked pay stubs and learner-mistake distractors', () => {
    // L1 seed 1 (gross, no overtime): 40 hrs @ $24.00 = $960.00 gross.
    // Taxes (10% fed $96.00 + 4% state $38.40 + 6% SS $57.60 + 2% Med $19.20) = $211.20; net = $748.80.
    const l1Gross = generateLevel(1, 1, CONTENT, LOOK);
    expect(l1Gross.ask).toBe('gross');
    expect(l1Gross.actual.regularHours).toBe(40);
    expect(l1Gross.actual.hourlyRateCents).toBe(2_400);
    expect(l1Gross.actual.overtimeHours).toBe(0);
    expect(l1Gross.amountAnswer).toBe(96_000);
    // Distractors: net ($748.80), off by 2 hours ($912.00), gross + deductions ($1,171.20).
    expect([...l1Gross.amountChoices].toSorted((a, b) => a - b)).toEqual([74_880, 91_200, 96_000, 117_120]);
    expect(l1Gross.slipLine).toBeNull();
    expect(l1Gross.slipChoices).toEqual([]);

    // L1 seed 2 (net, no overtime): 40 hrs @ $18.00 = $720.00 gross; deductions $158.40; net = $561.60.
    const l1Net = generateLevel(2, 1, CONTENT, LOOK);
    expect(l1Net.ask).toBe('net');
    expect(l1Net.actual.regularHours).toBe(40);
    expect(l1Net.actual.hourlyRateCents).toBe(1_800);
    expect(l1Net.amountAnswer).toBe(56_160);
    // Distractors: only subtracted federal tax ($648.00), gross ($720.00), added deductions ($878.40).
    expect([...l1Net.amountChoices].toSorted((a, b) => a - b)).toEqual([56_160, 64_800, 72_000, 87_840]);

    // L2 seed 1 (deductions): 40 hrs @ $24.00 = $960.00 gross; deductions = $211.20.
    const l2Ded = generateLevel(1, 2, CONTENT, LOOK);
    expect(l2Ded.ask).toBe('deductions');
    expect(l2Ded.amountAnswer).toBe(21_120);
    // Distractors: fed + state only ($134.40), forgot Medicare ($192.00), net pay ($748.80).
    expect([...l2Ded.amountChoices].toSorted((a, b) => a - b)).toEqual([13_440, 19_200, 21_120, 74_880]);

    // L3 seed 1 (overtime): 40 reg @ $24.00 ($960) + 10 OT @ $36.00 (1.5x) = $360.00 overtime pay.
    const l3Ot = generateLevel(1, 3, CONTENT, LOOK);
    expect(l3Ot.ask).toBe('overtime');
    expect(l3Ot.actual.regularHours).toBe(40);
    expect(l3Ot.actual.overtimeHours).toBe(10);
    expect(l3Ot.actual.overtimeRateCents).toBe(3_600);
    expect(l3Ot.amountAnswer).toBe(36_000);
    // Distractors: forgot 1.5x ($240.00), off by 1 base hour ($384.00), regular pay ($960.00).
    expect([...l3Ot.amountChoices].toSorted((a, b) => a - b)).toEqual([24_000, 36_000, 38_400, 96_000]);

    // L3 seed 2 (gross with overtime): 40 @ $18.00 ($720) + 10 OT @ $27.00 ($270) = $990.00 gross.
    const l3Gross = generateLevel(2, 3, CONTENT, LOOK);
    expect(l3Gross.ask).toBe('gross');
    expect(l3Gross.amountAnswer).toBe(99_000);
    // Distractors: regular pay only ($720.00), net pay ($772.20), gross + deductions ($1,207.80).
    expect([...l3Gross.amountChoices].toSorted((a, b) => a - b)).toEqual([72_000, 77_220, 99_000, 120_780]);

    // L5 seed 2 (overtime slip): 40 @ $18.00 ($720) + 10 OT printed at 1x ($180 instead of $270).
    // Printed gross follows lines ($900.00), 22% taxes ($198.00) + $35.00 health = $233.00, net = $667.00.
    const l5Slip = generateLevel(2, 5, CONTENT, LOOK);
    expect(l5Slip.ask).toBe('slip');
    expect(l5Slip.slipLine).toBe('overtime');
    expect(l5Slip.printed.regularPayCents).toBe(72_000);
    expect(l5Slip.printed.overtimePayCents).toBe(18_000);
    expect(l5Slip.printed.grossPayCents).toBe(90_000);
    expect(l5Slip.printed.totalDeductionsCents).toBe(23_300);
    expect(l5Slip.printed.netPayCents).toBe(66_700);
    expect(l5Slip.amountAnswer).toBeNull();
    expect(l5Slip.amountChoices).toEqual([]);
  });

  it('generates exact numeric questions, expected ask pools, and mistake distractors for levels 1 to 3', async () => {
    vi.resetModules();
    const { generateLevel: freshGenerateLevel } = await import('./level.ts');
    const seenAsksByLevel = new Map<number, Set<PaycheckAsk>>();
    const seenPayPeriods = new Set<string>();

    for (let difficulty = 1; difficulty <= 3; difficulty += 1) {
      const asks = new Set<PaycheckAsk>();
      seenAsksByLevel.set(difficulty, asks);

      for (let seed = 1; seed <= 60; seed += 1) {
        const level = freshGenerateLevel(seed, difficulty, CONTENT, LOOK);
        const { actual } = level;
        seenPayPeriods.add(level.payPeriod);
        expect(level.payPeriod, `L${String(difficulty)} seed ${String(seed)} pay period`).toMatch(
          /^[A-Z][a-z]+ \d+ - [A-Z][a-z]+ \d+$/,
        );

        expect(actual.grossPayCents).toBe(actual.regularPayCents + actual.overtimePayCents);
        expect(actual.netPayCents).toBe(actual.grossPayCents - actual.totalDeductionsCents);
        expect(actual.netPayCents).toBeGreaterThan(0);
        expect(actual.healthBenefitCents, `L${String(difficulty)} should have no health plan deduction`).toBe(0);
        expect(actual.overtimeHours > 0, `L${String(difficulty)} seed ${String(seed)} overtime flag`).toBe(
          difficulty === 3,
        );
        expect(
          difficulty === 3 ? actual.regularHours === 40 : actual.regularHours >= 20,
          `L${String(difficulty)} seed ${String(seed)} regular hours`,
        ).toBe(true);

        asks.add(level.ask);
        expect(level.printed).toEqual(actual);
        expect(level.slipLine).toBeNull();
        expect(level.slipChoices).toEqual([]);

        const spec = expectedNumericSpec(level);
        expect(level.amountAnswer, `L${String(difficulty)} seed ${String(seed)} ${level.ask} answer`).toBe(spec.answer);
        expect([...level.amountChoices].toSorted((a, b) => a - b)).toEqual(
          [...spec.expectedChoices].toSorted((a, b) => a - b),
        );
      }
    }

    expect(seenAsksByLevel.get(1)).toEqual(new Set<PaycheckAsk>(['gross', 'net']));
    expect(seenAsksByLevel.get(2)).toEqual(new Set<PaycheckAsk>(['deductions', 'net']));
    expect(seenAsksByLevel.get(3)).toEqual(new Set<PaycheckAsk>(['overtime', 'gross', 'net']));
    expect(seenPayPeriods.size).toBe(5);
  });

  it('generates exactly one visible, realistic arithmetic slip on levels 4 and 5 across 200 seeds', () => {
    for (const difficulty of [4, 5]) {
      const signsBySlip = new Map<string, Set<number>>([
        ['regular', new Set()],
        ['overtime', new Set()],
        ['deductions', new Set()],
        ['net', new Set()],
      ]);
      const seenSlips = new Set<string | null>();

      for (let seed = 1; seed <= 200; seed += 1) {
        const level = generateLevel(seed, difficulty, CONTENT, LOOK);
        expect(level.ask).toBe('slip');
        expect(level.amountAnswer).toBeNull();
        expect(level.amountChoices).toEqual([]);
        expect(level.slipLine).not.toBeNull();
        expect(level.actual.healthBenefitCents, `L${String(difficulty)} health benefit`).toBeGreaterThan(0);

        const expectedChoices =
          difficulty === 5 ? ['deductions', 'net', 'overtime', 'regular'] : ['deductions', 'net', 'regular'];
        expect([...level.slipChoices].toSorted()).toEqual(expectedChoices);
        expect(level.slipChoices).toContain(level.slipLine);
        seenSlips.add(level.slipLine);

        // Judged from the printed stub alone, the way a teen has to: one line, and only one, is off.
        const stub = level.printed;
        const deductionLines =
          stub.federalTaxCents +
          stub.stateTaxCents +
          stub.socialSecurityCents +
          stub.medicareCents +
          stub.healthBenefitCents;
        const doesNotAddUp = [
          stub.grossPayCents !== stub.regularPayCents + stub.overtimePayCents ? 'gross' : null,
          stub.regularPayCents !== stub.regularHours * stub.hourlyRateCents ? 'regular' : null,
          stub.overtimePayCents !== stub.overtimeHours * stub.overtimeRateCents ? 'overtime' : null,
          stub.totalDeductionsCents !== deductionLines ? 'deductions' : null,
          stub.netPayCents !== stub.grossPayCents - stub.totalDeductionsCents ? 'net' : null,
        ].filter((item) => item !== null);
        expect(doesNotAddUp, `L${String(difficulty)} seed ${String(seed)} single off line`).toEqual([level.slipLine]);

        // Every slip is a clear whole-dollar payroll mistake, never an invisible sub-cent rounding blip.
        const { actualDelta, expectedAbs } = slipDifference(level, deductionLines);
        expect(
          Math.abs(actualDelta),
          `L${String(difficulty)} seed ${String(seed)} ${String(level.slipLine)} slip`,
        ).toBe(expectedAbs);
        if (level.slipLine !== null) {
          signsBySlip.get(level.slipLine)?.add(Math.sign(actualDelta));
        }
      }

      expect(signsBySlip.get('regular'), `L${String(difficulty)} regular slips go both high and low`).toEqual(
        new Set([-1, 1]),
      );
      expect(signsBySlip.get('deductions'), `L${String(difficulty)} deductions slips go both high and low`).toEqual(
        new Set([-1, 1]),
      );
      expect(signsBySlip.get('net'), `L${String(difficulty)} net slips go both high and low`).toEqual(new Set([-1, 1]));
      expect(seenSlips.size).toBe(difficulty === 5 ? 4 : 3);
    }
  });

  it('clamps difficulty, stays deterministic per seed, and varies across seeds', () => {
    expect(generateLevel(10, 0, CONTENT, LOOK)).toEqual(generateLevel(10, 1, CONTENT, LOOK));
    expect(generateLevel(10, 8, CONTENT, LOOK)).toEqual(generateLevel(10, 5, CONTENT, LOOK));
    expect(generateLevel(10, 2.4, CONTENT, LOOK).difficulty).toBe(2);
    expect(generateLevel(10, 2.6, CONTENT, LOOK).difficulty).toBe(3);

    expect(generateLevel(42, 3, CONTENT, LOOK)).toEqual(generateLevel(42, 3, CONTENT, LOOK));
    const seen = new Set(
      Array.from({ length: 20 }, (_, i) => generateLevel(i + 1, 2, CONTENT, LOOK).actual.netPayCents),
    );
    expect(seen.size).toBeGreaterThan(5);
  });
});

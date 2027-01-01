import { describe, expect, it } from 'vitest';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { generateLevel } from './level.ts';

const CONTENT = asContentBand('band-13-17');
const LOOK = asLookBand('band-13-17');

describe('read-a-paycheck level generator', () => {
  it('generates exact numeric questions for levels 1 to 3 across 30 seeds', () => {
    for (let difficulty = 1; difficulty <= 3; difficulty += 1) {
      for (let seed = 1; seed <= 30; seed += 1) {
        const level = generateLevel(seed, difficulty, CONTENT, LOOK);
        expect(level.actual.grossPayCents).toBe(level.actual.regularPayCents + level.actual.overtimePayCents);
        expect(level.actual.netPayCents).toBe(level.actual.grossPayCents - level.actual.totalDeductionsCents);
        expect(level.actual.netPayCents).toBeGreaterThan(0);
        expect(level.ask).not.toBe('slip');
        expect(level.amountAnswer).not.toBeNull();
        expect(level.amountChoices).toHaveLength(4);
        expect(new Set(level.amountChoices).size).toBe(4);
        expect(level.amountChoices.filter((c) => c === level.amountAnswer)).toHaveLength(1);
        expect(level.printed).toEqual(level.actual);
      }
    }
  });

  it('generates exactly one arithmetic slip on levels 4 and 5 across 30 seeds', () => {
    for (const difficulty of [4, 5]) {
      for (let seed = 1; seed <= 200; seed += 1) {
        const level = generateLevel(seed, difficulty, CONTENT, LOOK);
        expect(level.ask).toBe('slip');
        expect(level.slipLine).not.toBeNull();
        expect(level.slipChoices).toContain(level.slipLine);
        expect(new Set(level.slipChoices).size).toBe(level.slipChoices.length);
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
        expect(doesNotAddUp).toEqual([level.slipLine]);
      }
    }
  });

  it('adds overtime at L3 and L5, health deduction and slips at L4-L5, and varies by seed', () => {
    const l1 = generateLevel(10, 1, CONTENT, LOOK);
    const l3 = generateLevel(10, 3, CONTENT, LOOK);
    const l4 = generateLevel(10, 4, CONTENT, LOOK);
    const l5 = generateLevel(10, 5, CONTENT, LOOK);

    expect(l1.actual.overtimeHours).toBe(0);
    expect(l1.actual.healthBenefitCents).toBe(0);
    expect(l3.actual.overtimeHours).toBeGreaterThan(0);
    expect(l3.actual.overtimeRateCents).toBe(Math.round((l3.actual.hourlyRateCents * 3) / 2));
    expect(l4.ask).toBe('slip');
    expect(l4.actual.healthBenefitCents).toBeGreaterThan(0);
    expect(l5.actual.overtimeHours).toBeGreaterThan(0);
    expect(l5.slipChoices).toHaveLength(4);
    expect(generateLevel(42, 3, CONTENT, LOOK)).toEqual(generateLevel(42, 3, CONTENT, LOOK));
    const seen = new Set(
      Array.from({ length: 20 }, (_, i) => generateLevel(i + 1, 2, CONTENT, LOOK).actual.netPayCents),
    );
    expect(seen.size).toBeGreaterThan(5);
  });
});

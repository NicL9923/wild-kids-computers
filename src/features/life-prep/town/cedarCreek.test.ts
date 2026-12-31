import { describe, expect, it } from 'vitest';
import {
  computeInsuranceClaim,
  computePaycheck,
  computePretendTax,
  PAYROLL_RATES_BPS,
  POST_SCHOOL_PATH_IDS,
  POST_SCHOOL_PATHS,
  simulateCreditCardFixedPayment,
  simulateCreditCardMinimum,
  simulateInstallmentLoan,
  simulatePayInFull,
} from './cedarCreek.ts';
import { bpsOfCents, formatBps, formatCents, formatDollars, formatSignedCents, formatUnitPrice } from './money.ts';

describe('money formatting and basis points', () => {
  it('formats whole cents, whole dollars, signed deltas, unit prices, and basis points', () => {
    expect(formatCents(0)).toBe('$0.00');
    expect(formatCents(123_456)).toBe('$1,234.56');
    expect(formatCents(-4_505)).toBe('−$45.05');
    expect(formatDollars(140_000)).toBe('$1,400');
    expect(formatDollars(140_050)).toBe('$1,400.50');
    expect(formatSignedCents(2_500)).toBe('+$25.00');
    expect(formatSignedCents(-2_500)).toBe('−$25.00');
    expect(formatUnitPrice(360, 12, 'oz')).toBe('$0.30/oz');
    expect(formatBps(1800)).toBe('18%');
    expect(formatBps(600)).toBe('6%');
    expect(formatBps(250)).toBe('2.5%');
  });

  it('rounds basis points half away from zero in whole cents', () => {
    expect(bpsOfCents(100_000, 600)).toBe(6_000);
    expect(bpsOfCents(100_000, 200)).toBe(2_000);
    expect(bpsOfCents(100, 50)).toBe(1); // 0.5 cents -> 1 cent
  });
});

describe('computePaycheck worked examples', () => {
  it('uses round pretend payroll rates instead of real statutory FICA rates', () => {
    expect(PAYROLL_RATES_BPS.socialSecurity).toBe(600);
    expect(PAYROLL_RATES_BPS.medicare).toBe(200);
    expect(PAYROLL_RATES_BPS.federalWithholding).toBe(1000);
    expect(PAYROLL_RATES_BPS.stateWithholding).toBe(400);
  });

  it('computes a regular 2-week paycheck with no overtime', () => {
    // 40 regular hours at $20.00/hr = $800.00 gross (80,000 cents)
    // Federal 10% = $80.00, State 4% = $32.00, SS 6% = $48.00, Medicare 2% = $16.00
    // Total deductions = $176.00, Net pay = $624.00
    const stub = computePaycheck({ regularHours: 40, hourlyRateCents: 2_000 });
    expect(stub.grossPayCents).toBe(80_000);
    expect(stub.federalTaxCents).toBe(8_000);
    expect(stub.stateTaxCents).toBe(3_200);
    expect(stub.socialSecurityCents).toBe(4_800);
    expect(stub.medicareCents).toBe(1_600);
    expect(stub.totalDeductionsCents).toBe(17_600);
    expect(stub.netPayCents).toBe(62_400);
  });

  it('computes overtime at 1.5x and health deduction', () => {
    // 40 hrs @ $18.00 = $720.00; 6 OT hrs @ $27.00 = $162.00; Gross = $882.00 (88,200 cents)
    // Federal 10% = 8,820; State 4% = 3,528; SS 6% = 5,292; Medicare 2% = 1,764
    // Health = $35.00 (3,500) -> Total deductions = 22,904 -> Net = 65,296
    const stub = computePaycheck({
      regularHours: 40,
      overtimeHours: 6,
      hourlyRateCents: 1_800,
      healthBenefitCents: 3_500,
    });
    expect(stub.overtimeRateCents).toBe(2_700);
    expect(stub.regularPayCents).toBe(72_000);
    expect(stub.overtimePayCents).toBe(16_200);
    expect(stub.grossPayCents).toBe(88_200);
    expect(stub.federalTaxCents).toBe(8_820);
    expect(stub.stateTaxCents).toBe(3_528);
    expect(stub.socialSecurityCents).toBe(5_292);
    expect(stub.medicareCents).toBe(1_764);
    expect(stub.totalDeductionsCents).toBe(22_904);
    expect(stub.netPayCents).toBe(65_296);
  });
});

describe('computePretendTax worked examples', () => {
  it('returns zero tax owed and full refund of withholding below the standard deduction', () => {
    const result = computePretendTax(1_100_000, 65_000);
    expect(result.taxableIncomeCents).toBe(0);
    expect(result.taxOwedCents).toBe(0);
    expect(result.refundOrBalanceCents).toBe(65_000);
    expect(result.outcome).toBe('refund');
  });

  it('computes single-bracket tax and distinguishes refund vs balance owed', () => {
    // $22,000 wages - $14,000 standard deduction = $8,000 taxable @ 10% = $800 owed
    const refundCase = computePretendTax(2_200_000, 105_000);
    expect(refundCase.taxableIncomeCents).toBe(800_000);
    expect(refundCase.taxOwedCents).toBe(80_000);
    expect(refundCase.refundOrBalanceCents).toBe(25_000);
    expect(refundCase.outcome).toBe('refund');

    const oweCase = computePretendTax(2_200_000, 62_000);
    expect(oweCase.taxOwedCents).toBe(80_000);
    expect(oweCase.refundOrBalanceCents).toBe(-18_000);
    expect(oweCase.outcome).toBe('owe');
  });

  it('applies progressive marginal brackets only to dollars inside each bracket', () => {
    // $36,000 wages - $14,000 standard deduction = $22,000 taxable
    // First $12,000 @ 10% = $1,200; next $10,000 @ 15% = $1,500 -> Total owed = $2,700 (not 15% of $22,000 = $3,300)
    const result = computePretendTax(3_600_000, 290_000);
    expect(result.taxableIncomeCents).toBe(2_200_000);
    expect(result.taxOwedCents).toBe(270_000);
    expect(result.refundOrBalanceCents).toBe(20_000);
    expect(result.outcome).toBe('refund');
    expect(result.bracketSlices).toEqual([
      { amountCents: 1_200_000, rateBps: 1000, taxCents: 120_000 },
      { amountCents: 1_000_000, rateBps: 1500, taxCents: 150_000 },
    ]);
  });
});

describe('borrowing math worked examples', () => {
  it('paying a credit card in full charges zero interest', () => {
    const full = simulatePayInFull(120_000, 2400);
    expect(full.months).toBe(1);
    expect(full.totalInterestCents).toBe(0);
    expect(full.totalPaidCents).toBe(120_000);
  });

  it('simulates credit card minimum payment exactly month by month', () => {
    // Worked example: $1,200.00 (120,000 cents) at 24% APR (2% monthly)
    // Month 1: interest = $24.00 (2,400), 1% principal = $12.00 (1,200) -> payment = max($25, $36) = $36.00
    // Ending balance after month 1 = $1,188.00 (118,800)
    const minPlan = simulateCreditCardMinimum({ principalCents: 120_000, annualRateBps: 2400 });
    expect(minPlan.firstMonthlyPaymentCents).toBe(3_600);
    expect(minPlan.totalPaidCents).toBe(minPlan.principalCents + minPlan.totalInterestCents);
    // Exact verified values for 120,000 @ 24% APR, floor $25, 1% principal + interest:
    // Paying only minimums takes 92 months (7 yrs 8 mos) and adds $1,287.00 in interest.
    expect(minPlan.months).toBe(92);
    expect(minPlan.totalInterestCents).toBe(128_700);
    expect(minPlan.totalPaidCents).toBe(248_700);
  });

  it('simulates a small balance where the $25 floor pays it off in 3 months (worked by hand)', () => {
    // $60.00 (6,000 cents) at 24% APR (2% monthly), floor $25.00
    // M1: int = 120, due = 6,120, pay = 2,500 -> bal = 3,620
    // M2: int = 72 (72.4 -> 72), due = 3,692, pay = 2,500 -> bal = 1,192
    // M3: int = 24 (23.84 -> 24), due = 1,216, pay = 1,216 -> bal = 0
    // Total interest = 120 + 72 + 24 = 216 cents; Total paid = 6,216 cents
    const small = simulateCreditCardMinimum({ principalCents: 6_000, annualRateBps: 2400 });
    expect(small.months).toBe(3);
    expect(small.firstMonthlyPaymentCents).toBe(2_500);
    expect(small.totalInterestCents).toBe(216);
    expect(small.totalPaidCents).toBe(6_216);
  });

  it('simulates a fixed monthly card payment cleanly and rejects non-amortizing payments', () => {
    const fixed = simulateCreditCardFixedPayment({
      principalCents: 120_000,
      annualRateBps: 2400,
      monthlyPaymentCents: 10_000,
    });
    expect(fixed.months).toBe(14);
    expect(fixed.totalPaidCents).toBe(fixed.principalCents + fixed.totalInterestCents);
    expect(fixed.totalInterestCents).toBeLessThan(20_000);

    expect(() =>
      simulateCreditCardFixedPayment({ principalCents: 120_000, annualRateBps: 2400, monthlyPaymentCents: 2_400 }),
    ).toThrow(/amortizes/);
  });

  it('simulates a fixed-term installment loan with exact final payment adjustment', () => {
    // $1,200.00 (120,000 cents) at 12% APR (1% monthly) for 12 months
    // Standard payment = 120000 * 0.01 / (1 - 1.01^-12) = 10661.85 -> 10,662 cents ($106.62/mo)
    const loan = simulateInstallmentLoan({ principalCents: 120_000, annualRateBps: 1200, termMonths: 12 });
    expect(loan.months).toBe(12);
    expect(loan.firstMonthlyPaymentCents).toBe(10_662);
    expect(loan.totalPaidCents).toBe(loan.principalCents + loan.totalInterestCents);
    // Exact 12-month interest on $1,200 @ 12% APR is ~$79.42
    expect(loan.totalInterestCents).toBe(7_942);
    expect(loan.totalPaidCents).toBe(127_942);
  });
});

describe('computeInsuranceClaim', () => {
  it('applies deductible and policy limit for covered claims, and pays $0 on exclusions', () => {
    // Covered $2,200 theft with $500 deductible and $15,000 limit -> you pay $500, insurer pays $1,700
    expect(
      computeInsuranceClaim({ lossCents: 220_000, deductibleCents: 50_000, limitCents: 1_500_000, covered: true }),
    ).toEqual({
      lossCents: 220_000,
      deductibleCents: 50_000,
      limitCents: 1_500_000,
      covered: true,
      youPayCents: 50_000,
      insurerPaysCents: 170_000,
    });

    // Loss smaller than deductible -> you pay the loss, insurer pays $0
    expect(
      computeInsuranceClaim({ lossCents: 30_000, deductibleCents: 50_000, limitCents: 1_500_000, covered: true }),
    ).toMatchObject({ youPayCents: 30_000, insurerPaysCents: 0 });

    // Excluded peril (e.g., flood on standard renters) -> insurer pays $0
    expect(
      computeInsuranceClaim({ lossCents: 400_000, deductibleCents: 50_000, limitCents: 1_500_000, covered: false }),
    ).toMatchObject({ youPayCents: 400_000, insurerPaysCents: 0 });
  });
});

describe('POST_SCHOOL_PATHS', () => {
  it('includes all seven paths with equal structure and no duplicates', () => {
    expect(POST_SCHOOL_PATHS.map((p) => p.id)).toEqual([...POST_SCHOOL_PATH_IDS]);
    expect(POST_SCHOOL_PATHS).toHaveLength(7);
  });
});

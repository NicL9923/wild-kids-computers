import { bpsOfCents } from './money.ts';

/**
 * Shared pretend-town model for every Life prep activity.
 *
 * Town: Cedar Creek, in the pretend state of Westbrook (WB).
 * All monetary figures are integer cents. All rates, brackets, rents, and prices are pretend
 * figures for learning; real rates and laws differ by place.
 */

export interface PretendPerson {
  readonly id: string;
  readonly name: string;
  readonly address: string;
  readonly email: string;
}

export const PRETEND_PEOPLE: readonly PretendPerson[] = [
  {
    id: 'jordan',
    name: 'Jordan Patel',
    address: '142 Elm Lane, Cedar Creek, WB',
    email: 'jordan.patel@westbrook.example',
  },
  {
    id: 'maya',
    name: 'Maya Morales',
    address: '218 Oak Terrace, Cedar Creek, WB',
    email: 'maya.morales@westbrook.example',
  },
  {
    id: 'sam',
    name: 'Sam Brooks',
    address: '85 Maple Court, Cedar Creek, WB',
    email: 'sam.brooks@westbrook.example',
  },
  {
    id: 'devon',
    name: 'Devon Carter',
    address: '309 Pine Street, Cedar Creek, WB',
    email: 'devon.carter@westbrook.example',
  },
  {
    id: 'riley',
    name: 'Riley Chen',
    address: '47 Birch Road, Cedar Creek, WB',
    email: 'riley.chen@westbrook.example',
  },
  {
    id: 'alex',
    name: 'Alex Rivera',
    address: '514 Willow Way, Cedar Creek, WB',
    email: 'alex.rivera@westbrook.example',
  },
] as const;

export interface PretendEmployer {
  readonly id: string;
  readonly name: string;
  readonly role: string;
}

export const PRETEND_EMPLOYERS = [
  { id: 'library', name: 'Elmwood Public Library', role: 'Library Assistant' },
  { id: 'bakery', name: 'Riverbend Bakery', role: 'Counter Associate' },
  { id: 'hardware', name: 'Oak Street Hardware', role: 'Stock & Sales Clerk' },
  { id: 'parks', name: 'Meadowview Parks Dept.', role: 'Trail & Park Aide' },
  { id: 'bikes', name: 'Harbor Bike Shop', role: 'Repair Bench Helper' },
  { id: 'market', name: 'Maple Grove Market', role: 'Grocery Cashier' },
  { id: 'clinic', name: 'Pinewood Health Clinic', role: 'Front Desk Helper' },
  { id: 'roasters', name: 'Summit Coffee Roasters', role: 'Shift Barista' },
] as const satisfies readonly [PretendEmployer, PretendEmployer, ...PretendEmployer[]];

/** Hourly wages in Cedar Creek (integer cents per hour). */
export const HOURLY_WAGES_CENTS = [1500, 1600, 1750, 1800, 2000, 2200, 2400] as const;

/**
 * Pretend payroll deduction rates in basis points (100 bps = 1%).
 * Every rate is a round pretend town figure so no real current tax rate appears in the app.
 */
export const PAYROLL_RATES_BPS = {
  socialSecurity: 600,
  medicare: 200,
  federalWithholding: 1000,
  stateWithholding: 400,
} as const;

export interface PaycheckBreakdown {
  readonly regularHours: number;
  readonly overtimeHours: number;
  readonly hourlyRateCents: number;
  readonly overtimeRateCents: number;
  readonly regularPayCents: number;
  readonly overtimePayCents: number;
  readonly grossPayCents: number;
  readonly federalTaxCents: number;
  readonly stateTaxCents: number;
  readonly socialSecurityCents: number;
  readonly medicareCents: number;
  readonly healthBenefitCents: number;
  readonly totalDeductionsCents: number;
  readonly netPayCents: number;
}

/** Everything on a pay stub below the pay lines: gross pay, each deduction, their total, and net pay. */
export function addUpStub(params: {
  readonly regularPayCents: number;
  readonly overtimePayCents: number;
  readonly federalRateBps?: number | undefined;
  readonly stateRateBps?: number | undefined;
  readonly healthBenefitCents?: number | undefined;
}) {
  const grossPayCents = params.regularPayCents + params.overtimePayCents;

  const federalTaxCents = bpsOfCents(grossPayCents, params.federalRateBps ?? PAYROLL_RATES_BPS.federalWithholding);
  const stateTaxCents = bpsOfCents(grossPayCents, params.stateRateBps ?? PAYROLL_RATES_BPS.stateWithholding);
  const socialSecurityCents = bpsOfCents(grossPayCents, PAYROLL_RATES_BPS.socialSecurity);
  const medicareCents = bpsOfCents(grossPayCents, PAYROLL_RATES_BPS.medicare);
  const healthBenefitCents = params.healthBenefitCents ?? 0;

  const totalDeductionsCents =
    federalTaxCents + stateTaxCents + socialSecurityCents + medicareCents + healthBenefitCents;
  const netPayCents = grossPayCents - totalDeductionsCents;

  return {
    grossPayCents,
    federalTaxCents,
    stateTaxCents,
    socialSecurityCents,
    medicareCents,
    healthBenefitCents,
    totalDeductionsCents,
    netPayCents,
  };
}

/** Computes an exact whole-cent paycheck for a single pay period. */
export function computePaycheck(params: {
  readonly regularHours: number;
  readonly overtimeHours?: number;
  readonly hourlyRateCents: number;
  readonly federalRateBps?: number;
  readonly stateRateBps?: number;
  readonly healthBenefitCents?: number;
}): PaycheckBreakdown {
  const overtimeHours = params.overtimeHours ?? 0;
  const overtimeRateCents = Math.round((params.hourlyRateCents * 3) / 2);
  const regularPayCents = params.regularHours * params.hourlyRateCents;
  const overtimePayCents = overtimeHours * overtimeRateCents;
  const { federalRateBps, stateRateBps, healthBenefitCents } = params;
  const added = addUpStub({ regularPayCents, overtimePayCents, federalRateBps, stateRateBps, healthBenefitCents });

  return {
    regularHours: params.regularHours,
    overtimeHours,
    hourlyRateCents: params.hourlyRateCents,
    overtimeRateCents,
    regularPayCents,
    overtimePayCents,
    ...added,
  };
}

/**
 * Pretend Cedar Creek / Westbrook annual income tax schedule (whole cents).
 * Standard deduction: $14,000.
 * Progressive brackets on taxable income:
 * - First $12,000 at 10%
 * - $12,000 to $45,000 at 15%
 * - Over $45,000 at 22%
 */
export const PRETEND_TAX_RULES = {
  standardDeductionCents: 1_400_000,
  brackets: [
    { upToCents: 1_200_000, rateBps: 1000 },
    { upToCents: 4_500_000, rateBps: 1500 },
    { upToCents: Number.POSITIVE_INFINITY, rateBps: 2200 },
  ],
} as const;

export interface PretendTaxReturn {
  readonly grossWagesCents: number;
  readonly standardDeductionCents: number;
  readonly taxableIncomeCents: number;
  readonly taxOwedCents: number;
  readonly taxWithheldCents: number;
  /** Positive when a refund is due (overpaid); negative when a balance is owed. */
  readonly refundOrBalanceCents: number;
  readonly outcome: 'refund' | 'owe' | 'even';
  readonly bracketSlices: readonly {
    readonly amountCents: number;
    readonly rateBps: number;
    readonly taxCents: number;
  }[];
}

/** Computes an exact pretend annual tax return using Cedar Creek's progressive brackets. */
export function computePretendTax(grossWagesCents: number, taxWithheldCents: number): PretendTaxReturn {
  const standardDeductionCents = PRETEND_TAX_RULES.standardDeductionCents;
  const taxableIncomeCents = Math.max(0, grossWagesCents - standardDeductionCents);

  let remaining = taxableIncomeCents;
  let prevCap = 0;
  let taxOwedCents = 0;
  const bracketSlices: { amountCents: number; rateBps: number; taxCents: number }[] = [];

  for (const bracket of PRETEND_TAX_RULES.brackets) {
    if (remaining <= 0) break;
    const width = Number.isFinite(bracket.upToCents) ? bracket.upToCents - prevCap : remaining;
    const slice = Math.min(remaining, width);
    const taxCents = bpsOfCents(slice, bracket.rateBps);
    bracketSlices.push({ amountCents: slice, rateBps: bracket.rateBps, taxCents });
    taxOwedCents += taxCents;
    remaining -= slice;
    prevCap = bracket.upToCents;
  }

  const refundOrBalanceCents = taxWithheldCents - taxOwedCents;
  const outcome = refundOrBalanceCents > 0 ? 'refund' : refundOrBalanceCents < 0 ? 'owe' : 'even';

  return {
    grossWagesCents,
    standardDeductionCents,
    taxableIncomeCents,
    taxOwedCents,
    taxWithheldCents,
    refundOrBalanceCents,
    outcome,
    bracketSlices,
  };
}

/**
 * Exact whole-cent borrowing simulator.
 *
 * Explicit assumptions:
 * - Monthly interest rate = APR / 12 (applied each month to the current balance, rounded to nearest cent).
 * - No late fees, no annual fees, and no new charges after the initial balance.
 * - Credit card minimum payment rule: max(minFloorCents, monthlyInterest + round(balance * minPrincipalBps / 10000)),
 *   capped at (balance + monthlyInterest). Default floor = $25.00 (2,500 cents), default principal slice = 1% (100 bps).
 */
const BORROWING_DEFAULTS = {
  minFloorCents: 2_500,
  minPrincipalBps: 100,
  maxMonths: 600,
} as const;

export interface BorrowingSummary {
  readonly principalCents: number;
  readonly annualRateBps: number;
  readonly months: number;
  readonly firstMonthlyPaymentCents: number;
  readonly totalPaidCents: number;
  readonly totalInterestCents: number;
}

/** Rounds a raw cent value half away from zero. */
function roundCents(value: number): number {
  return value >= 0 ? Math.floor(value + 0.5) : -Math.floor(-value + 0.5);
}

/** Simulates paying a credit card balance in full by the due date (0% interest during grace period). */
export function simulatePayInFull(principalCents: number, annualRateBps: number): BorrowingSummary {
  return {
    principalCents,
    annualRateBps,
    months: 1,
    firstMonthlyPaymentCents: principalCents,
    totalPaidCents: principalCents,
    totalInterestCents: 0,
  };
}

/** Simulates paying only the monthly minimum on a credit card balance until paid off. */
export function simulateCreditCardMinimum(params: {
  readonly principalCents: number;
  readonly annualRateBps: number;
  readonly minFloorCents?: number;
  readonly minPrincipalBps?: number;
}): BorrowingSummary {
  const {
    principalCents,
    annualRateBps,
    minFloorCents = BORROWING_DEFAULTS.minFloorCents,
    minPrincipalBps = BORROWING_DEFAULTS.minPrincipalBps,
  } = params;

  let balance = principalCents;
  let months = 0;
  let totalPaid = 0;
  let totalInterest = 0;
  let firstMonthlyPaymentCents = 0;

  while (balance > 0 && months < BORROWING_DEFAULTS.maxMonths) {
    months += 1;
    const interest = roundCents((balance * annualRateBps) / (10_000 * 12));
    const principalSlice = bpsOfCents(balance, minPrincipalBps);
    const rulePayment = Math.max(minFloorCents, interest + principalSlice);
    const dueTotal = balance + interest;
    const payment = Math.min(dueTotal, rulePayment);

    if (months === 1) firstMonthlyPaymentCents = payment;
    totalPaid += payment;
    totalInterest += interest;
    balance = dueTotal - payment;
  }

  return {
    principalCents,
    annualRateBps,
    months,
    firstMonthlyPaymentCents,
    totalPaidCents: totalPaid,
    totalInterestCents: totalInterest,
  };
}

/** Simulates paying a fixed monthly amount on a credit card balance (such as a faster payoff plan). */
export function simulateCreditCardFixedPayment(params: {
  readonly principalCents: number;
  readonly annualRateBps: number;
  readonly monthlyPaymentCents: number;
}): BorrowingSummary {
  const { principalCents, annualRateBps, monthlyPaymentCents } = params;
  let balance = principalCents;
  let months = 0;
  let totalPaid = 0;
  let totalInterest = 0;

  while (balance > 0 && months < BORROWING_DEFAULTS.maxMonths) {
    months += 1;
    const interest = roundCents((balance * annualRateBps) / (10_000 * 12));
    if (monthlyPaymentCents <= interest && balance > 0) {
      throw new RangeError('monthlyPaymentCents must exceed first month interest so the balance amortizes.');
    }
    const dueTotal = balance + interest;
    const payment = Math.min(dueTotal, monthlyPaymentCents);
    totalPaid += payment;
    totalInterest += interest;
    balance = dueTotal - payment;
  }

  return {
    principalCents,
    annualRateBps,
    months,
    firstMonthlyPaymentCents: Math.min(
      principalCents + roundCents((principalCents * annualRateBps) / (10_000 * 12)),
      monthlyPaymentCents,
    ),
    totalPaidCents: totalPaid,
    totalInterestCents: totalInterest,
  };
}

/**
 * Simulates a fixed-term installment loan with monthly compounding (rate = APR / 12, no fees).
 * Monthly payment uses the standard amortization formula rounded to whole cents, with the final
 * month paying the exact remaining balance plus final month interest.
 */
export function simulateInstallmentLoan(params: {
  readonly principalCents: number;
  readonly annualRateBps: number;
  readonly termMonths: number;
}): BorrowingSummary {
  const { principalCents, annualRateBps, termMonths } = params;
  if (termMonths <= 0) throw new RangeError('termMonths must be positive.');

  const monthlyRate = annualRateBps / (10_000 * 12);
  const scheduledPayment =
    monthlyRate === 0
      ? roundCents(principalCents / termMonths)
      : roundCents((principalCents * monthlyRate) / (1 - (1 + monthlyRate) ** -termMonths));

  let balance = principalCents;
  let totalPaid = 0;
  let totalInterest = 0;

  for (let month = 1; month <= termMonths && balance > 0; month += 1) {
    const interest = roundCents((balance * annualRateBps) / (10_000 * 12));
    const dueTotal = balance + interest;
    const payment = month === termMonths ? dueTotal : Math.min(dueTotal, scheduledPayment);
    totalPaid += payment;
    totalInterest += interest;
    balance = dueTotal - payment;
  }

  return {
    principalCents,
    annualRateBps,
    months: termMonths,
    firstMonthlyPaymentCents: scheduledPayment,
    totalPaidCents: totalPaid,
    totalInterestCents: totalInterest,
  };
}

export interface ClaimOutcome {
  readonly lossCents: number;
  readonly deductibleCents: number;
  readonly limitCents: number;
  readonly covered: boolean;
  readonly youPayCents: number;
  readonly insurerPaysCents: number;
}

/** Calculates exact whole-cent claim split given coverage, deductible, and policy limit. */
export function computeInsuranceClaim(params: {
  readonly lossCents: number;
  readonly deductibleCents: number;
  readonly limitCents: number;
  readonly covered: boolean;
}): ClaimOutcome {
  const { lossCents, deductibleCents, limitCents, covered } = params;
  if (!covered) {
    return {
      lossCents,
      deductibleCents,
      limitCents,
      covered: false,
      youPayCents: lossCents,
      insurerPaysCents: 0,
    };
  }
  const deductiblePaid = Math.min(lossCents, deductibleCents);
  const remainingLoss = Math.max(0, lossCents - deductiblePaid);
  const insurerPaysCents = Math.min(remainingLoss, limitCents);
  const youPayCents = lossCents - insurerPaysCents;
  return {
    lossCents,
    deductibleCents,
    limitCents,
    covered: true,
    youPayCents,
    insurerPaysCents,
  };
}

/** All seven post-school paths, with equal representation and no ranking. */
export const POST_SCHOOL_PATH_IDS = [
  'college',
  'community-college',
  'trade-school',
  'apprenticeship',
  'military',
  'work',
  'time-to-decide',
] as const;

export type PostSchoolPathId = (typeof POST_SCHOOL_PATH_IDS)[number];

export interface PostSchoolPathData {
  readonly id: PostSchoolPathId;
  readonly yearsRange: string;
  readonly annualTuitionRangeCents: readonly [number, number];
  readonly earnsWhileStarting: boolean;
  readonly startingPayRangeCentsPerYear: readonly [number, number];
  readonly hasServiceContract: boolean;
}

/**
 * Pretend Cedar Creek / Westbrook benchmark ranges for the seven paths after school.
 * Equal fields for every path; none is ranked above another.
 */
export const POST_SCHOOL_PATHS: readonly PostSchoolPathData[] = [
  {
    id: 'college',
    yearsRange: '4 years',
    annualTuitionRangeCents: [1_100_000, 2_800_000],
    earnsWhileStarting: false,
    startingPayRangeCentsPerYear: [4_800_000, 6_500_000],
    hasServiceContract: false,
  },
  {
    id: 'community-college',
    yearsRange: '2 years',
    annualTuitionRangeCents: [350_000, 550_000],
    earnsWhileStarting: false,
    startingPayRangeCentsPerYear: [3_800_000, 5_400_000],
    hasServiceContract: false,
  },
  {
    id: 'trade-school',
    yearsRange: '6 mos - 2 yrs',
    annualTuitionRangeCents: [600_000, 1_500_000],
    earnsWhileStarting: false,
    startingPayRangeCentsPerYear: [4_200_000, 5_800_000],
    hasServiceContract: false,
  },
  {
    id: 'apprenticeship',
    yearsRange: '2 - 4 years',
    annualTuitionRangeCents: [0, 100_000],
    earnsWhileStarting: true,
    startingPayRangeCentsPerYear: [3_600_000, 5_000_000],
    hasServiceContract: false,
  },
  {
    id: 'military',
    yearsRange: '3 - 6 yr contract',
    annualTuitionRangeCents: [0, 0],
    earnsWhileStarting: true,
    startingPayRangeCentsPerYear: [2_600_000, 3_600_000],
    hasServiceContract: true,
  },
  {
    id: 'work',
    yearsRange: 'Starts right away',
    annualTuitionRangeCents: [0, 0],
    earnsWhileStarting: true,
    startingPayRangeCentsPerYear: [3_000_000, 4_000_000],
    hasServiceContract: false,
  },
  {
    id: 'time-to-decide',
    yearsRange: '6 - 12 months',
    annualTuitionRangeCents: [0, 400_000],
    earnsWhileStarting: true,
    startingPayRangeCentsPerYear: [1_500_000, 3_200_000],
    hasServiceContract: false,
  },
] as const;

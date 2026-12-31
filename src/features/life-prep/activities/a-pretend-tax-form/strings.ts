import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('a-pretend-tax-form', {
  title: { text: 'A pretend tax form' },
  goal: {
    text: 'Copies wages and tax withheld from a wage slip onto a numbered tax form and works out a refund or amount owed.',
    silent: 'parent',
  },
  instruction: { text: 'Read the wage slip and fill in the highlighted boxes on the annual tax form.' },
  finishLine: { text: 'You compared tax withheld from paychecks against tax owed on a sample tax return.' },
  togetherLine: { text: 'Look at a blank sample W-2 together and find Box 1 for wages and Box 2 for tax withheld.' },
  formBadge: { text: 'FORM CC-1040', silent: 'decorative' },
  slipTitle: { text: 'Wage Slip (W-2 Style)', silent: 'decorative' },
  formTitle: { text: 'Annual Tax Return', silent: 'decorative' },
  ratesLine1: { text: 'Standard deduction: $14,000', silent: 'decorative' },
  ratesLine2: {
    text: 'Sample brackets on taxable income: 10% up to $12,000, then 15% from $12,000 to $45,000.',
    silent: 'decorative',
  },
  boxWages: { text: 'Box 1: Annual wages', silent: 'decorative' },
  boxWithheld: { text: 'Box 2: Tax already withheld', silent: 'decorative' },
  line1Wages: { text: 'Total wages', silent: 'decorative' },
  line2Deduction: { text: 'Standard deduction', silent: 'decorative' },
  line3Taxable: { text: 'Taxable income (Line 1 minus Line 2)', silent: 'decorative' },
  line4Owed: { text: 'Tax owed from brackets', silent: 'decorative' },
  line5Withheld: { text: 'Tax already withheld from pay', silent: 'decorative' },
  line6Result: { text: 'Refund or amount owed', silent: 'decorative' },
  qStep1Single: { text: 'Fill in Line 3: subtract the $14,000 standard deduction from total wages.' },
  qStep1TwoJobs: { text: 'Fill in Line 1: add Box 1 from both wage slips together.' },
  qStep2Outcome: { text: 'Fill in Line 6: compare tax withheld (Line 5) with tax owed (Line 4).' },
  outcomeRefundPrefix: { text: 'Refund of', silent: 'decorative' },
  outcomeOwePrefix: { text: 'Owe', silent: 'decorative' },
  whyStep1PickedGross: {
    text: 'That is total wages on Line 1. Subtract the $14,000 standard deduction to get taxable income.',
  },
  whyStep1PickedDeduction: { text: 'That is the standard deduction itself. Subtract it from Line 1 to fill Line 3.' },
  whyStep1SingleGeneral: { text: 'Subtract Line 2 from Line 1 to find taxable income for Line 3.' },
  whyStep1PickedOneJob: { text: 'That is only one job. Add Box 1 from both wage slips together for Line 1.' },
  whyStep1TwoJobsGeneral: { text: 'Add Box 1 from both wage slips to find total wages for Line 1.' },
  whyStep2ShouldBeRefund: {
    text: 'Line 5 withheld is greater than Line 4 owed, so the extra money comes back as a refund.',
  },
  whyStep2ShouldBeOwe: {
    text: 'Line 5 withheld is less than Line 4 owed, so the remaining difference is owed.',
  },
  whyStep2WrongAmount: { text: 'The direction is right. Find the exact difference between Line 5 and Line 4.' },
  explainStep1Single: {
    text: 'Subtract the standard deduction from total wages to find taxable income. Only taxable income is taxed.',
  },
  explainStep1TwoJobs: {
    text: 'When you work two jobs in one year, add Box 1 from every wage slip together on Line 1.',
  },
  explainRefund: {
    text: 'More tax was withheld from paychecks than was owed. A refund is your own overpaid money coming back to you.',
  },
  explainOwe: {
    text: 'Less tax was withheld from paychecks than was owed, so the remaining difference is paid when filing.',
  },
  officialSource: {
    text: 'IRS Understanding Taxes and your state tax agency for real forms, rates, and filing rules.',
    silent: 'decorative',
  },
});

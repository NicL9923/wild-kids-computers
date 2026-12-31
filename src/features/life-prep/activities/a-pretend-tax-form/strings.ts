import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('a-pretend-tax-form', {
  title: { text: 'A pretend tax form' },
  goal: {
    text: 'Copies wages and tax withheld from a pretend wage slip onto a pretend tax form and works out a refund or amount owed.',
    silent: 'parent',
  },
  instruction: { text: 'Read the pretend Cedar Creek wage slip and fill in the pretend tax form.' },
  finishLine: { text: 'You compared tax withheld from paychecks against tax owed on a pretend tax form.' },
  togetherLine: { text: 'Look at a blank sample W-2 together and find Box 1 for wages and Box 2 for tax withheld.' },
  slipTitle: { text: 'Pretend Wage Slip (Cedar Creek W-2 Style)', silent: 'decorative' },
  formTitle: { text: 'Pretend Annual Tax Return', silent: 'decorative' },
  ratesTitle: { text: 'Cedar Creek Pretend Tax Rules', silent: 'decorative' },
  ratesLine1: { text: 'Standard deduction: $14,000', silent: 'decorative' },
  ratesLine2: {
    text: 'Brackets on taxable income: 10% up to $12,000, then 15% from $12,000 to $45,000.',
    silent: 'decorative',
  },
  boxWages: { text: 'Box 1: Annual wages', silent: 'decorative' },
  boxWithheld: { text: 'Box 2: Tax already withheld', silent: 'decorative' },
  line1Wages: { text: 'Line 1. Total wages', silent: 'decorative' },
  line2Deduction: { text: 'Line 2. Standard deduction', silent: 'decorative' },
  line3Taxable: { text: 'Line 3. Taxable income (Line 1 minus Line 2)', silent: 'decorative' },
  line4Owed: { text: 'Line 4. Tax owed from brackets', silent: 'decorative' },
  line5Withheld: { text: 'Line 5. Tax already withheld from pay', silent: 'decorative' },
  line6Result: { text: 'Line 6. Refund or amount owed', silent: 'decorative' },
  pendingEntry: { text: 'To fill in', silent: 'decorative' },
  qStep1Single: { text: 'Step 1: What is the taxable income after subtracting the $14,000 standard deduction?' },
  qStep1TwoJobs: { text: 'Step 1: Combine Box 1 from both wage slips. What are the total wages for Line 1?' },
  qStep2Outcome: { text: 'Step 2: Compare tax already withheld (Line 5) with tax owed (Line 4). What goes on Line 6?' },
  outcomeRefundPrefix: { text: 'Refund of', silent: 'decorative' },
  outcomeOwePrefix: { text: 'Owe', silent: 'decorative' },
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

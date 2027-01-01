import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('what-borrowing-costs', {
  title: { text: 'What borrowing costs' },
  goal: {
    text: 'Compares paying a card in full, paying the monthly minimum, and a fixed installment loan using exact interest sums.',
    silent: 'parent',
  },
  instruction: { text: 'Compare the borrowing statement cards and complete the task.' },
  finishLine: { text: 'You compared paying in full, minimum payments, and installment loans.' },
  togetherLine: { text: 'Look at the Minimum Payment Warning box on a sample credit card statement together.' },
  docTitle: { text: 'Borrowing Statement Comparison', silent: 'decorative' },
  assumptionsNote: {
    text: 'Assumptions: monthly rate = APR / 12, minimum = interest + 1% principal (at least $25), no fees, no new charges.',
    silent: 'decorative',
  },
  itemLaptop: { text: 'Refurbished laptop for study', silent: 'decorative' },
  itemBike: { text: 'Commuter bike and lock', silent: 'decorative' },
  itemRepair: { text: 'Car brake and tire repair', silent: 'decorative' },
  itemTools: { text: 'Apprentice tool kit', silent: 'decorative' },
  planFull: { text: 'Pay card in full', silent: 'decorative' },
  planMinimum: { text: 'Card minimum only', silent: 'decorative' },
  planLoan: { text: 'Installment loan', silent: 'decorative' },
  planFixedCard: { text: 'Higher fixed card payment', silent: 'decorative' },
  rowApr: { text: 'APR (yearly rate)', silent: 'decorative' },
  rowMonthly: { text: 'First monthly payment', silent: 'decorative' },
  rowTime: { text: 'Time to pay off', silent: 'decorative' },
  rowInterest: { text: 'Total interest paid', silent: 'decorative' },
  rowTotal: { text: 'Total paid', silent: 'decorative' },
  monthsUnit: { text: 'months', silent: 'decorative' },
  oneMonth: { text: '1 month', silent: 'decorative' },
  qInterestAdded: { text: 'Fill in the blank Total interest paid box on the Card minimum statement.' },
  qLoanSavings: { text: 'How much interest does the installment loan save compared to paying only the card minimum?' },
  qTotalPaidMin: { text: 'Fill in the blank Total paid box (purchase plus interest) on the Card minimum statement.' },
  qFasterCardSavings: {
    text: 'How much interest do you save by paying the higher fixed card payment instead of the minimum?',
  },
  qBestUnderCap: {
    text: 'Tap the plan card on the statement that fits under the monthly payment cap with the least total interest.',
  },
  tapCardHint: { text: 'Tap one of the three plan cards above.', silent: 'decorative' },
  whyInterestPickedTotal: {
    text: 'That is the total paid including the purchase. Subtract the purchase price to find interest.',
  },
  whyInterestGeneral: { text: 'Subtract the starting purchase price from the total paid to find total interest.' },
  whyTotalPickedPrincipal: {
    text: 'That is only the starting purchase price. Add total interest paid to get total paid.',
  },
  whyTotalPickedInterest: {
    text: 'That is only the interest. Add the purchase price and interest together for total paid.',
  },
  whyTotalGeneral: { text: 'Add the purchase price and total interest paid together.' },
  whySavingsGeneral: { text: 'Subtract the lower-interest plan from the card minimum total interest.' },
  whyBestPickedFull: {
    text: 'Paying in full has zero interest, but the full balance is higher than the monthly payment cap.',
  },
  whyBestPickedMin: {
    text: 'Minimum payments fit the monthly cap, yet the higher APR and long payoff add much more interest.',
  },
  explainFullVsMin: {
    text: 'Paying the statement balance in full uses the grace period so interest is zero. Paying only minimums lets interest compound for years.',
  },
  explainLoanVsMin: {
    text: 'A lower APR and a fixed payoff schedule reduce total interest compared to lingering on a high-APR minimum payment.',
  },
  explainTotalMin: {
    text: 'Total paid equals the starting balance plus every dollar of monthly interest until the balance reaches zero.',
  },
  explainFixedVsMin: {
    text: 'Paying more than the minimum each month shrinks the principal faster, cutting both payoff time and interest.',
  },
  explainBestPlan: {
    text: 'Compare both the monthly payment and total interest. A lower-APR fixed loan beats a high-APR card minimum when you cannot pay in full.',
  },
  officialSource: {
    text: 'The Consumer Financial Protection Bureau (CFPB) credit card Minimum Payment Warning and installment loan guides.',
    silent: 'decorative',
  },
});

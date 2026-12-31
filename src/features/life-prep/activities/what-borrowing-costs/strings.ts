import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('what-borrowing-costs', {
  title: { text: 'What borrowing costs' },
  goal: {
    text: 'Compares paying a card in full, paying the monthly minimum, and a fixed installment loan using exact interest sums.',
    silent: 'parent',
  },
  instruction: { text: 'Compare the borrowing plans and choose the accurate answer.' },
  finishLine: { text: 'You compared paying in full, minimum payments, and installment loans.' },
  togetherLine: { text: 'Look at the Minimum Payment Warning box on a sample credit card statement together.' },
  docTitle: { text: 'Cedar Creek Borrowing Comparison', silent: 'decorative' },
  purchaseLabel: { text: 'Purchase', silent: 'decorative' },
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
  qInterestAdded: { text: 'How much extra interest do you pay with the card minimum instead of paying in full?' },
  qLoanSavings: { text: 'How much interest does the installment loan save compared to paying only the card minimum?' },
  qTotalPaidMin: { text: 'What is the total paid (purchase plus interest) if you pay only the card minimum?' },
  qFasterCardSavings: {
    text: 'How much interest do you save by paying the higher fixed card payment instead of the minimum?',
  },
  qBestUnderCap: {
    text: 'Which borrowing plan keeps the monthly payment affordable while charging the least total interest?',
  },
  choiceFull: { text: 'Pay card in full' },
  choiceMinimum: { text: 'Card minimum only' },
  choiceLoan: { text: 'Fixed installment loan' },
  choiceFixedCard: { text: 'Higher fixed card payment' },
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
    text: 'The Consumer Financial Protection Bureau (CFPB) credit card and installment loan guides.',
    silent: 'decorative',
  },
});

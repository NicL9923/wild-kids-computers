import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('compare-two-offers', {
  title: { text: 'Compare two offers' },
  goal: {
    text: 'Weighs pay, benefits, commute cost, and work hours across two pretend job offers.',
    silent: 'parent',
  },
  instruction: { text: 'Compare the two Cedar Creek job offers and pick the accurate answer.' },
  finishLine: { text: 'You weighed pay, benefits, commute costs, and hours across two job offers.' },
  togetherLine: {
    text: 'Compare two sample job listings together and list costs that do not appear in the hourly wage.',
  },
  docTitle: { text: 'Cedar Creek Job Offers (4-Week Monthly Estimate)', silent: 'decorative' },
  offerALabel: { text: 'Offer A', silent: 'decorative' },
  offerBLabel: { text: 'Offer B', silent: 'decorative' },
  rowWage: { text: 'Hourly pay', silent: 'decorative' },
  rowHours: { text: 'Hours per week', silent: 'decorative' },
  rowGrossMonth: { text: '4-week gross pay', silent: 'decorative' },
  rowHealth: { text: 'Employer health benefit', silent: 'decorative' },
  rowCommuteCost: { text: 'Monthly commute cost', silent: 'decorative' },
  rowCommuteTime: { text: 'Commute time per week', silent: 'decorative' },
  rowSchedule: { text: 'Schedule', silent: 'decorative' },
  schedFixed: { text: 'Fixed daytime shifts', silent: 'decorative' },
  schedEvenings: { text: 'Rotating evening shifts', silent: 'decorative' },
  hrsUnit: { text: 'hrs', silent: 'decorative' },
  perHr: { text: '/hr', silent: 'decorative' },
  perMo: { text: '/mo', silent: 'decorative' },
  qNetOfferA: { text: 'After subtracting monthly commute cost from 4-week gross pay, what does Offer A leave?' },
  qCompareNet: { text: 'After commute costs, which offer leaves more monthly pay, and by how much?' },
  qCompareWithHealth: {
    text: 'Count 4-week gross pay plus the employer health benefit, minus commute cost. Which offer has higher total monthly value?',
  },
  qEffectiveRate: {
    text: 'Count commute hours as part of your weekly time committed to the job. Which offer gives higher pay per committed hour?',
  },
  qFullTradeoff: {
    text: 'Jordan has evening classes three nights a week. Which offer fits fixed daytime shifts and still keeps strong monthly value?',
  },
  byWord: { text: 'by', silent: 'decorative' },
  choiceOfferAFixed: { text: 'Offer A (fixed daytime shifts)' },
  choiceOfferBFixed: { text: 'Offer B (fixed daytime shifts)' },
  choiceOfferAHigher: { text: 'Offer A pays more per committed hour' },
  choiceOfferBHigher: { text: 'Offer B pays more per committed hour' },
  choiceEqualRate: { text: 'Both pay the same per committed hour' },
  choiceNeitherFits: { text: 'Neither offer fits daytime hours' },
  explainNetA: { text: 'Multiply hourly pay by weekly hours times 4 weeks, then subtract the monthly commute cost.' },
  explainCompareNet: {
    text: 'A higher hourly rate can shrink fast once you subtract fuel, parking, or a longer bus commute.',
  },
  explainHealth: {
    text: 'Employer health contributions are part of total compensation. Add benefits and subtract commute costs to compare fairly.',
  },
  explainEffectiveRate: {
    text: 'Divide weekly net pay by total weekly hours (work hours plus commute hours) to see what your time actually earns.',
  },
  explainSchedule: {
    text: 'Pay matters, and so does a schedule you can keep alongside classes or family responsibilities.',
  },
  officialSource: {
    text: 'The U.S. Department of Labor and your state workforce agency for wage and benefit standards.',
    silent: 'decorative',
  },
});

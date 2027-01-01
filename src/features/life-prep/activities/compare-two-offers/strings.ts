import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('compare-two-offers', {
  title: { text: 'Compare two offers' },
  goal: {
    text: 'Weighs pay, benefits, commute cost, and work hours across two sample job offer letters.',
    silent: 'parent',
  },
  instruction: { text: 'Compare the two offer letters and complete the task.' },
  finishLine: { text: 'You weighed pay, benefits, commute costs, and hours across two job offers.' },
  togetherLine: {
    text: 'Compare two sample job listings together and list costs that do not appear in the hourly wage.',
  },
  docTitle: { text: 'Job Offer Letters (4-Week Estimate)', silent: 'decorative' },
  offerALabel: { text: 'Offer A', silent: 'decorative' },
  offerBLabel: { text: 'Offer B', silent: 'decorative' },
  rowWage: { text: 'Hourly pay', silent: 'decorative' },
  rowHours: { text: 'Hours per week', silent: 'decorative' },
  rowGrossMonth: { text: '4-week gross pay', silent: 'decorative' },
  rowHealth: { text: 'Employer health benefit', silent: 'decorative' },
  rowCommuteCost: { text: 'Monthly commute cost', silent: 'decorative' },
  rowCommuteTime: { text: 'Commute time per week', silent: 'decorative' },
  rowSchedule: { text: 'Schedule', silent: 'decorative' },
  rowNetAfterCommute: { text: '4-week pay after commute', silent: 'decorative' },
  sigManager: { text: 'Hiring Manager', silent: 'decorative' },
  schedFixed: { text: 'Fixed daytime shifts', silent: 'decorative' },
  schedEvenings: { text: 'Rotating evening shifts', silent: 'decorative' },
  hrsUnit: { text: 'hrs', silent: 'decorative' },
  perHr: { text: '/hr', silent: 'decorative' },
  perMo: { text: '/mo', silent: 'decorative' },
  qNetOfferA: { text: 'Fill in Offer A: subtract monthly commute cost from 4-week gross pay.' },
  qCompareNet: { text: 'After commute costs, which offer leaves more monthly pay, and by how much?' },
  qCompareWithHealth: {
    text: 'Count 4-week gross pay plus the employer health benefit, minus commute cost. Which offer has higher total monthly value?',
  },
  qEffectiveRate: {
    text: 'Count commute hours as part of your weekly time committed to the job. Tap the offer letter that pays more per committed hour.',
  },
  qFullTradeoff: {
    text: 'Jordan has evening classes three nights a week. Tap the offer letter that fits daytime shifts with higher total monthly value, or choose Neither if both conflict.',
  },
  tapLetterHint: { text: 'Tap Offer A or Offer B directly above.', silent: 'decorative' },
  byWord: { text: 'by', silent: 'decorative' },
  choiceEqualRate: { text: 'Both pay the same per committed hour' },
  choiceNeitherFits: { text: 'Neither offer fits daytime hours' },
  whyNetPickedGross: { text: 'That is 4-week gross pay before subtracting the monthly commute cost.' },
  whyNetAddedCommute: { text: 'Commute cost is an expense you pay, so subtract it instead of adding it.' },
  whyNetGeneral: { text: 'Subtract Offer A monthly commute cost from its 4-week gross pay.' },
  whyDeltaWrongWinner: {
    text: 'Check both offers after commute costs and benefits. The other offer leaves more each month.',
  },
  whyDeltaWrongGap: {
    text: 'You picked the right offer. Subtract the two monthly totals again to find the exact difference.',
  },
  whyRateWrongOffer: {
    text: 'Divide 4-week pay minus commute cost by total work plus commute hours. The other offer earns more per committed hour.',
  },
  whyRateNotEqual: {
    text: 'Divide 4-week pay minus commute cost by total work plus commute hours. One offer pays clearly more.',
  },
  whyScheduleWrongOffer: {
    text: 'Rotating evening shifts conflict with Jordan having evening classes three nights a week.',
  },
  whyScheduleBothConflict: {
    text: 'Both offer letters require rotating evening shifts, so neither fits around Jordan having evening classes.',
  },
  whyScheduleBothFitLowerValue: {
    text: 'Both offers fit daytime shifts. Add 4-week gross pay plus health benefits minus commute cost to see which totals more.',
  },
  whyScheduleOneFits: {
    text: 'At least one offer letter lists fixed daytime shifts that fit around evening classes.',
  },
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

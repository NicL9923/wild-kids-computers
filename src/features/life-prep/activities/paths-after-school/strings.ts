import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('paths-after-school', {
  title: { text: 'Paths after school' },
  goal: {
    text: 'Compares seven post-school paths by time, cost, pay, daily work, and commitment with equal space, and keeps a shortlist on this device.',
    silent: 'parent',
  },
  instruction: {
    text: 'Compare the seven paths after school, answer the scenario, and build a shortlist if you like.',
  },
  finishLine: { text: 'You compared post-school paths by time, cost, pay, and daily work.' },
  togetherLine: {
    text: 'Ask someone you trust what path they took after high school and what surprised them about it.',
  },
  explorerHeading: { text: 'Seven paths after school (equal space, no order)', silent: 'decorative' },
  shortlistHeading: { text: 'Your shortlist', silent: 'decorative' },
  shortlistEmpty: { text: 'None saved yet. Add any path you want to explore later.', silent: 'decorative' },
  addToShortlist: { text: 'Add to shortlist' },
  removeFromShortlist: { text: 'In shortlist (remove)' },
  fieldTime: { text: 'Time', silent: 'decorative' },
  fieldCost: { text: 'Pretend yearly tuition', silent: 'decorative' },
  fieldPay: { text: 'Pay while starting', silent: 'decorative' },
  fieldDaily: { text: 'Daily work', silent: 'decorative' },
  fieldRisks: { text: 'Commitment and risks', silent: 'decorative' },
  earnsYes: { text: 'Earns pay right away', silent: 'decorative' },
  earnsNo: { text: 'Mostly unpaid study unless working part-time', silent: 'decorative' },

  'path-college-name': { text: 'Four-year college' },
  'path-college-daily': { text: 'Lectures, labs, reading, and projects across a chosen major.', silent: 'decorative' },
  'path-college-risks': {
    text: 'Higher tuition and possible loans; full-time study delays full-time wages.',
    silent: 'decorative',
  },

  'path-community-college-name': { text: 'Community college' },
  'path-community-college-daily': {
    text: 'Two-year degree, career certificate, or transfer classes close to home.',
    silent: 'decorative',
  },
  'path-community-college-risks': {
    text: 'Must check credit transfer rules if planning to finish a four-year degree later.',
    silent: 'decorative',
  },

  'path-trade-school-name': { text: 'Trade school' },
  'path-trade-school-daily': {
    text: 'Hands-on shop classes for welding, HVAC, culinary, auto, or medical tech.',
    silent: 'decorative',
  },
  'path-trade-school-risks': {
    text: 'Tuition and tools cost money upfront; check job placement and licensing rules.',
    silent: 'decorative',
  },

  'path-apprenticeship-name': { text: 'Apprenticeship' },
  'path-apprenticeship-daily': {
    text: 'Paid on-the-job training with a mentor plus structured trade or tech classes.',
    silent: 'decorative',
  },
  'path-apprenticeship-risks': {
    text: 'Openings can be competitive; physical demands or multi-year training schedule.',
    silent: 'decorative',
  },

  'path-military-name': { text: 'Military service' },
  'path-military-daily': {
    text: 'Structured training, assigned job role, teamwork, housing, and education benefits.',
    silent: 'decorative',
  },
  'path-military-risks': {
    text: 'Binding multi-year contract, relocation, strict rules, and real physical danger.',
    silent: 'decorative',
  },

  'path-work-name': { text: 'Full-time work' },
  'path-work-daily': {
    text: 'Entry-level job building practical skills, references, and steady paychecks.',
    silent: 'decorative',
  },
  'path-work-risks': {
    text: 'Some fields require a credential later for higher pay; shifts can be unpredictable.',
    silent: 'decorative',
  },

  'path-time-to-decide-name': { text: 'Time to decide' },
  'path-time-to-decide-daily': {
    text: 'Part-time work, volunteering, or short courses while testing interests.',
    silent: 'decorative',
  },
  'path-time-to-decide-risks': {
    text: 'Needs a clear plan and budget so months pass with purpose and savings.',
    silent: 'decorative',
  },

  qApprenticeship: {
    text: 'Jordan wants paid hands-on electrical training with a mentor and almost zero tuition. Which path fits?',
  },
  qCommunityCollege: {
    text: 'Maya wants lower-cost classes close to home for two years with an option to transfer later. Which path fits?',
  },
  qCollege: {
    text: 'Sam plans on a field that legally requires a four-year bachelor degree. Which path fits?',
  },
  qTradeSchool: {
    text: 'Devon wants fast, structured shop training in welding for one year before applying to employers. Which path fits?',
  },
  qMilitary: {
    text: 'Riley is weighing a binding service contract that provides pay, housing, and later education benefits along with relocation and risk. Which path is this?',
  },
  qWork: {
    text: 'Alex wants steady paychecks right away without signing a multi-year training or service contract. Which path fits?',
  },
  qTimeToDecide: {
    text: 'Taylor is unsure what field fits yet and wants six months of part-time work and volunteering with a budget. Which path fits?',
  },

  explainNeutral: {
    text: 'Every path trades time, upfront cost, pay, and commitment differently. None sits above the others, and people often combine paths over a lifetime.',
  },
  officialSource: {
    text: 'The U.S. Department of Labor, Apprenticeship.gov, college net price calculators, and official service branch guides.',
    silent: 'decorative',
  },
});

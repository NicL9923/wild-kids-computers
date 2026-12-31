import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('number-line', {
  title: { text: 'Number line' },
  goal: {
    text: 'Finds where a number goes on a number line up to one thousand and across zero like a thermometer.',
    silent: 'parent',
  },
  missing: { text: 'Which number is missing? Pick it.' },
  missingThermometer: { text: 'Look at the thermometer. Which number is missing? Pick it.' },
  placeFor: { text: 'Find the place on the line for' },
  placeThermometer: { text: 'Find the place on the thermometer for' },
  whySign: { text: 'Watch the minus sign. Numbers left of zero are negative.' },
  whyStep: { text: 'Check how much each mark jumps by.' },
  // For screen readers: a place counted from a written number, never its own number, the answer.
  markAfter: { text: 'mark after', silent: 'decorative' },
  marksAfter: { text: 'marks after', silent: 'decorative' },
  markBefore: { text: 'mark before', silent: 'decorative' },
  marksBefore: { text: 'marks before', silent: 'decorative' },
  belowZero: { text: 'Below zero', silent: 'decorative' },
  aboveZero: { text: 'Above zero', silent: 'decorative' },
});

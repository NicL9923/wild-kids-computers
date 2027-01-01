import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('decimals-on-the-line', {
  title: { text: 'Decimals on the line' },
  goal: { text: 'Reads, places, and compares tenths and hundredths on a number line.', silent: 'parent' },
  atArrow: { text: 'Which number is the arrow pointing to?' },
  findMark: { text: 'Find the mark for' },
  whichGreater: { text: 'Which decimal is greater? Compare the tenths first.' },
  whyLengthTrap: {
    text: 'Compare the tenths place first. More digits after the point does not make a bigger number.',
    allow: ['point'],
  },
  whyTenthsOrder: { text: 'Look at the tenths digit first, then the hundredths.' },
  lineHiddenHint: { text: 'The line will show where they sit after you answer.', silent: 'decorative' },
  // A decimal point, not a score.
  point: { text: '.', speech: 'point', allow: ['point'] },
  eachTenth: { text: 'Each step is one tenth.' },
  eachHundredth: { text: 'Each step is one hundredth.' },
});

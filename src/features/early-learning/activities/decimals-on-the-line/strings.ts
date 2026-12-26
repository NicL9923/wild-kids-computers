import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('decimals-on-the-line', {
  title: { text: 'Decimals on the line' },
  goal: { text: 'Reads and places tenths and hundredths on a number line.', silent: 'parent' },
  atArrow: { text: 'Which number is the arrow pointing to?' },
  findMark: { text: 'Find the mark for' },
  // A decimal point, not a score.
  point: { text: '.', speech: 'point', allow: ['point'] },
  eachTenth: { text: 'Each step is one tenth.' },
  eachHundredth: { text: 'Each step is one hundredth.' },
});

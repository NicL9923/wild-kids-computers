import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('decimals-on-the-line', {
  title: { text: 'Decimals on the line' },
  goal: { text: 'Reads and places tenths and hundredths on a number line.', silent: 'parent' },
  atArrow: { text: 'Which number is the arrow pointing to?' },
  clickMark: { text: 'Click the mark for' },
  // A decimal point, not a score.
  point: { text: '.', speech: 'point', allow: ['point'] },
  eachTenth: { text: 'Each mark is one tenth.' },
  eachHundredth: { text: 'Each mark is one hundredth.' },
});

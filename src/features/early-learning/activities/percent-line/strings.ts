import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('percent-line', {
  title: { text: 'Percent line' },
  goal: {
    text: 'Finds percents, parts, and wholes on a double number line from zero to one hundred percent.',
    silent: 'parent',
  },
  partInstruction: { text: 'Use the double number line. Find the amount that matches the percent.' },
  percentInstruction: { text: 'Use the double number line. What percent matches the amount?' },
  wholeInstruction: { text: 'Use the double number line to find the whole at one hundred percent.' },
  finishLine: { text: 'You read percents right off the double number line.' },
  togetherLine: { text: 'Look at a battery bar or a sale sign together and estimate half, a quarter, or ten percent.' },
  whyPercentNotAmount: { text: 'Percent means parts out of one hundred, not the final amount.' },
  whyUseBenchmark: {
    text: 'Use fifty percent as half, twenty-five percent as a quarter, or ten percent as one tenth.',
  },
  whyFindWhole: { text: 'Scale from the marked percent up to one hundred percent.' },
  ofWord: { text: 'of' },
  isWord: { text: 'is' },
  amountLabel: { text: 'Amount', silent: 'decorative' },
  percentLabel: { text: 'Percent', silent: 'decorative' },
  choicesLabel: { text: 'Answers to choose from', silent: 'decorative' },
});

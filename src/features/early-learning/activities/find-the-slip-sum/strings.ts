import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('find-the-slip-sum', {
  title: { text: 'Find the slip in a sum' },
  goal: {
    text: 'Checks a worked math problem step by step, spots the one calculation slip, and fixes it.',
    silent: 'parent',
  },
  instruction: { text: 'One step in this worked sum has a slip. Pick the step with the slip, then fix it.' },
  prompt: { text: 'Check each step and spot the one slip.' },
  finishLine: { text: 'You checked every worked sum and fixed each slip.' },
  togetherLine: { text: 'Work out a two-digit sum together on paper, splitting tens and ones into steps.' },
  fixedWhy: { text: 'Now every step in this calculation is true.' },
  stepLabel: { text: 'Step' },
});

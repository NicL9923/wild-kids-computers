import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('ways-to-make-ten', {
  title: { text: 'All the ways to make ten' },
  goal: {
    text: 'Finds every pair of whole numbers that adds to a target sum and decides when all ways have been found.',
    silent: 'parent',
  },
  instruction: { text: 'Pick two numbers that add up to the target. Find every way, then press I found them all.' },
  finishLine: { text: 'You found every pair that makes each target sum.' },
  togetherLine: { text: 'Take ten spoons and see how many different ways you can split them into two piles.' },
  targetPrefix: { text: 'Make' },
  tryStartingWith: { text: 'Try starting with' },
  notTargetSum: { text: 'Those two numbers make a different sum. Try another pair.' },
  pickNumbersLabel: { text: 'Numbers to pick from', silent: 'decorative' },
  firstPickedLabel: { text: 'First number picked', silent: 'decorative' },
  cancelPick: { text: 'Clear pick' },
});

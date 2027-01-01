import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('count-to-twenty', {
  title: { text: 'Count to twenty' },
  goal: {
    text: 'Counts in order from zero to twenty and finds the missing number on a number track.',
    silent: 'parent',
  },
  instruction: { text: 'Count along and find the missing number.' },
  instructionDown: { text: 'Count backward and find the missing number.' },
  countAlong: { text: 'Count along' },
  missingSpot: { text: 'Missing number' },
  whatGoesHere: { text: 'hmm' },
  finishLine: { text: 'You found the missing numbers on the track.' },
  togetherLine: { text: 'Count steps together up to twenty and pause for your child to say the next number.' },
  trackLabel: { text: 'Number track', silent: 'decorative' },
  choicesLabel: { text: 'Numbers to choose from', silent: 'decorative' },
  blankMark: { text: '?', silent: 'decorative' },
});

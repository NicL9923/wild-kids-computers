import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('add-and-subtract', {
  title: { text: 'Add and take away' },
  goal: { text: 'Adds and takes away by counting things, then with written numbers.', silent: 'parent' },
  add: { text: 'Put the two groups together. How many are there? Pick the number.' },
  subtract: { text: 'Some go away. How many are left? Pick the number.' },
  whatIs: { text: 'What is' },
  startAt: { text: 'Start at' },
  gone: { text: 'Gone', silent: 'decorative' },
});

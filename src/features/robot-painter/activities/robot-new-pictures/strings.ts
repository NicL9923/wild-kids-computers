import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('robot-new-pictures', {
  title: { text: 'New robot pictures' },
  goal: { text: 'Plan new robot drawings made from a seed.', silent: 'parent' },
  instruction: { text: 'Make a program to draw this new picture. Then press go.' },
});

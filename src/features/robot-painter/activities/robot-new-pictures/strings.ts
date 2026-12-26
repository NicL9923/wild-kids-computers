import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('robot-new-pictures', {
  title: { text: 'New robot pictures' },
  goal: { text: 'Plans a program for a picture the child has not seen before.', silent: 'parent' },
  instruction: { text: 'Make a program to draw this new picture. Then press go.' },
});

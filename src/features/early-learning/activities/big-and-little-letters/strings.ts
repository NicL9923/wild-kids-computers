import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('big-and-little-letters', {
  title: { text: 'Big and little letters' },
  goal: { text: 'Matches a capital letter to its lowercase letter.', silent: 'parent' },
  instruction: { text: 'Find the little letter for' },
  instructionShown: { text: 'Find the matching little letter.' },
  letters: { text: 'Little letters to choose from', silent: 'decorative' },
});

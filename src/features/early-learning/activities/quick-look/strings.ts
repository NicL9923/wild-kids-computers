import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('quick-look', {
  title: { text: 'Quick look' },
  goal: { text: 'Sees how many dots there are without counting one by one.', silent: 'parent' },
  instruction: { text: 'Look at the dots. Press the leaf when you are ready.' },
  howMany: { text: 'How many did you see?' },
  coverButton: { text: 'Cover with the leaf' },
  lookAgainButton: { text: 'Look again' },
  dotsCard: { text: 'Dots card', silent: 'decorative' },
  coveredCard: { text: 'Dots covered by a leaf', silent: 'decorative' },
  choicesLabel: { text: 'How many', silent: 'decorative' },
  dotsWord: { text: 'dots', silent: 'decorative' },
  dotWord: { text: 'dot', silent: 'decorative' },
});

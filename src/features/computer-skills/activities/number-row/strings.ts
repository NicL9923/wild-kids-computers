import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('number-row', {
  title: { text: 'Number row' },
  goal: { text: 'Finds a digit on the number row of the keyboard.', silent: 'parent' },
  instruction: { text: 'Press the number shown on the card.' },
  press: { text: 'Press the number' },
  tap: { text: 'Tap the number' },
});

import { defineStrings } from '../../core/strings/defineStrings.ts';

/** The home map. Each place says its name when the pointer or the keyboard reaches it. */
export const strings = defineStrings('home', {
  title: { text: 'The meadow' },
  instruction: { text: 'Pick a place to play.' },
  // The oldest band's words for the same choice.
  choosePlace: { text: 'Choose where to go.' },
  'place-paint-studio': { text: 'Paint studio' },
  'place-early-learning': { text: 'Letters and numbers' },
  'place-early-learning-older': { text: 'Words and math' },
  'place-toy-desktop': { text: 'Toy computer' },
  'place-computer-skills': { text: 'Computer skills' },
  'place-robot-painter': { text: 'Robot painter' },
  'place-life-prep': { text: 'Life prep' },
  askGrownUp: { text: 'Ask a grown-up to open a place to play.' },
  changePlayer: { text: 'Change player' },
});

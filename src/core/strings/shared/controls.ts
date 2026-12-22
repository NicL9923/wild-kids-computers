import { defineStrings } from '../defineStrings.ts';

/**
 * The names of the controls every screen shares. A control has one name everywhere, so a child
 * who learned it on one screen knows it on the next, and an adult helping says the same words.
 * `checkCatalogs` rejects these words, and other words for the same controls, anywhere else.
 */
export const strings = defineStrings('screen-controls', {
  replay: { text: 'Hear it again' },
  /** A toggle: pressed means the sound is off. */
  soundOff: { text: 'Sound off' },
  /** The way out to the screen before. */
  goBack: { text: 'Go back' },
  /** The way out to the home map. */
  backToMeadow: { text: 'Back to the meadow' },
});

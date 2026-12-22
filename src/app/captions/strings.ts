import { defineStrings } from '../../core/strings/defineStrings.ts';

/** The "Show the words" setting, in plain adult language for the parent corner. */
export const strings = defineStrings('captions', {
  showWords: { text: 'Show the words', silent: 'parent' },
  showWordsAbout: {
    text: 'What the app says also appears along the bottom of the screen.',
    silent: 'parent',
  },
});

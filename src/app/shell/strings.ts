import { defineStrings } from '../../core/strings/defineStrings.ts';

/** Controls the shell screens share, and the screen for a place that is not built yet. */
export const strings = defineStrings('shell', {
  grownUps: { text: 'Grown-ups', silent: 'parent' },
  notFound: { text: 'This place is not ready yet.' },
  tryAgain: { text: 'Try again' },
  notOpened: { text: 'This place did not open. Try again, or go back to the meadow.' },
  appNotOpened: { text: 'This did not open. Try again, or get a grown-up.' },
});

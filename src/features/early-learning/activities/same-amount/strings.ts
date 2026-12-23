import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('same-amount', {
  title: { text: 'Same amount' },
  goal: {
    text: 'Finds fractions that show the same amount, such as one half and two fourths.',
    silent: 'parent',
  },
  findPicture: { text: 'Find the picture that shows the same amount as' },
  howMany: { text: 'How many' },
  areSame: { text: 'are the same amount as' },
  whichSame: { text: 'Which fraction is the same amount as' },
  whichFewer: { text: 'Which fraction with fewer parts is the same amount as' },
  sameAs: { text: 'is the same amount as' },
  multiply: { text: 'Multiply the top and the bottom by' },
  divide: { text: 'Divide the top and the bottom by' },
  halves: { text: 'halves' },
  thirds: { text: 'thirds' },
  fourths: { text: 'fourths' },
  fifths: { text: 'fifths' },
  // Said with its second "s", the voice makes another word of it.
  sixths: { text: 'sixths', speech: '/sˈɪkθs/' },
  eighths: { text: 'eighths' },
  ninths: { text: 'ninths' },
  tenths: { text: 'tenths' },
  twelfths: { text: 'twelfths' },
  twelfth: { text: 'twelfth' },
  pictures: { text: 'Pictures to choose from', silent: 'decorative' },
  fractions: { text: 'Fractions to choose from', silent: 'decorative' },
  equals: { text: '=', silent: 'decorative' },
});

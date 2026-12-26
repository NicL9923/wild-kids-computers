import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('share-it-out', {
  title: { text: 'Share it out' },
  goal: {
    text: 'Divides by sharing things into equal groups, with some left over at the harder levels.',
    silent: 'parent',
  },
  share: { text: 'Share' },
  onto: { text: 'onto' },
  plates: { text: 'plates, the same on each.' },
  howMany: { text: 'How many go on each plate?' },
  andLeft: { text: 'Put as many as you can on each plate. How many on each plate, and how many are left over?' },
  shareAgain: { text: 'There are enough left to share again.' },
  dealOne: { text: 'Put one on each plate' },
  each: { text: 'on each plate' },
  leftOver: { text: 'left over' },
  things: { text: 'Things left to share', silent: 'decorative' },
  plate: { text: 'Plate', silent: 'decorative' },
  answers: { text: 'Answers to choose from', silent: 'decorative' },
});

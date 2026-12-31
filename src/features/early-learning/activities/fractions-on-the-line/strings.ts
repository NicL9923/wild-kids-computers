import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('fractions-on-the-line', {
  title: { text: 'Fractions on the line' },
  goal: {
    text: 'Places, compares, adds, and takes away fractions on a number line, including unlike denominators.',
    silent: 'parent',
  },
  findMark: { text: 'Find the mark for' },
  atArrow: { text: 'Which fraction is the arrow pointing to?' },
  whichGreater: { text: 'Which fraction is greater?' },
  startAt: { text: 'Start at' },
  jumpAdd: { text: 'and add' },
  jumpSubtract: { text: 'and take away' },
  whereLand: { text: 'Click where you land on the line.' },
  whyDirection: { text: 'Check the sign. Plus moves right and take away moves left.' },
  whySameParts: { text: 'Turn both fractions into the same size parts on the line first.' },
  andWord: { text: 'and' },
  isGreater: { text: 'is greater.' },
  choicesLabel: { text: 'Fractions to choose from', silent: 'decorative' },
  firstLine: { text: 'First number line', silent: 'decorative' },
  secondLine: { text: 'Second number line', silent: 'decorative' },
  equalPartsPerWhole: { text: 'equal parts in each whole', silent: 'decorative' },
});

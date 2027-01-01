import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('split-the-rectangle', {
  title: { text: 'Split the rectangle' },
  goal: {
    text: 'Multiplies larger numbers and fractions by splitting a rectangle into simpler parts and adding the areas.',
    silent: 'parent',
  },
  wholeInstruction: { text: 'Add the parts of the split rectangle to find the total.' },
  partInstruction: { text: 'First find the area of the missing box in the rectangle.' },
  fractionInstruction: {
    text: 'Look at the double-shaded corner. What fraction of the whole rectangle is shaded twice?',
  },
  finishLine: { text: 'Splitting rectangles makes big multiplication much simpler.' },
  togetherLine: { text: 'Sketch a split rectangle on paper to multiply two two-digit numbers together.' },
  whyCornersOnly: { text: 'Remember all four parts of the rectangle, not just the tens and ones corners.' },
  whyAddedPart: { text: 'Multiply the two sides of that box instead of adding them.' },
  whyFractionParts: { text: 'Count the double-shaded squares over all the squares in the whole rectangle.' },
  outOf: { text: 'out of' },
  totalLabel: { text: 'Total', silent: 'decorative' },
  choicesLabel: { text: 'Answers to choose from', silent: 'decorative' },
});

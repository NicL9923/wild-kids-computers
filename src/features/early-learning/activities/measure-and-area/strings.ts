import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('measure-and-area', {
  title: { text: 'Measure and area' },
  goal: {
    text: 'Measures length with unit blocks and a ruler, then covers and computes the area of rectangles.',
    silent: 'parent',
  },
  unitsInstruction: { text: 'Lay unit blocks end to end with no gaps. How many units long is the bar?' },
  rulerInstruction: { text: 'Read the ruler. How many units long is the bar?' },
  rulerOffsetInstruction: { text: 'Look where the bar starts and ends on the ruler. How many units long is it?' },
  coverAreaInstruction: { text: 'Count the unit squares inside the rectangle. What is its area?' },
  computeAreaInstruction: { text: 'Find the area of the rectangle in square units.' },
  missingSideInstruction: { text: 'Use the area and the known side to find the missing side length.' },
  finishLine: { text: 'You measured lengths and areas like a builder.' },
  togetherLine: { text: 'Measure a table or book together with paperclips, blocks, or a ruler.' },
  whyOffsetRuler: { text: 'The bar does not start at zero. Count the units from where it starts to where it ends.' },
  whyPerimeterTrap: { text: 'Count all the squares inside the rectangle, not just the sides.' },
  whyAddedSides: { text: 'To find area, multiply the rows by the columns instead of adding.' },
  addUnit: { text: 'Place unit block', silent: 'decorative' },
  removeUnit: { text: 'Remove unit block', silent: 'decorative' },
  unitsPlaced: { text: 'Units placed', silent: 'decorative' },
  unitsWord: { text: 'units' },
  squareUnitsWord: { text: 'square units' },
  areaLabel: { text: 'Area', silent: 'decorative' },
  showGrid: { text: 'Show unit squares', silent: 'decorative' },
});

import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('shape-sorter', {
  title: { text: 'Shape sorter' },
  goal: {
    text: 'Recognizes shapes in any turn or proportion, spots near misses, and sorts by sides and corners.',
    silent: 'parent',
  },
  instruction: { text: 'Put each shape in the hole it fits.' },
  findTriangles: { text: 'Find every triangle. Watch out for open or curved shapes.' },
  findSquares: { text: 'Find every square. Even a turned square is still a square.' },
  findRectangles: { text: 'Find every rectangle. Tall or wide, it has four straight sides.' },
  sortSidesInstruction: { text: 'Sort each shape into the box that matches its sides.' },
  whyOpenTriangle: { text: 'This has three sides, but it is open.' },
  whyCurvedSide: { text: 'One side is curved, not straight.' },
  whyOpenShape: { text: 'This shape is open, so the sides do not close.' },
  whyWrongSides: { text: 'Count the straight sides on this shape.' },
  whyTriangleStill: { text: 'Three straight closed sides make a triangle, no matter how it turns.' },
  binCurved: { text: 'Curved, 0 corners' },
  binThree: { text: '3 sides, 3 corners' },
  binFour: { text: '4 sides, 4 corners' },
  binMore: { text: 'More than 4 sides' },
  shapes: { text: 'Shapes', silent: 'decorative' },
  holes: { text: 'Holes', silent: 'decorative' },
  nearMissLabel: { text: 'Almost shape', silent: 'decorative' },
  binsLabel: { text: 'Side count boxes', silent: 'decorative' },
});

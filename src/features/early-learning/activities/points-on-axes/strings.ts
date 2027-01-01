import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('points-on-axes', {
  title: { text: 'Points on axes', allow: ['point'] },
  goal: {
    text: 'Places and names coordinate points where grid lines meet from zero, then across all four quadrants.',
    silent: 'parent',
    allow: ['point'],
  },
  placeInstruction: { text: 'Click where the grid lines meet for' },
  nameInstruction: {
    text: 'Which coordinates name the marked point? Start at zero, go across, then up or down.',
    allow: ['point'],
  },
  reflectXInstruction: { text: 'Reflect the blue dot across the horizontal x axis.' },
  reflectYInstruction: { text: 'Reflect the blue dot across the vertical y axis.' },
  finishLine: { text: 'You plotted points across the axes.', allow: ['point'] },
  togetherLine: {
    text: 'Draw a quick axis from zero on graph paper and hide a treasure point for each other.',
    allow: ['point'],
  },
  whySwapped: { text: 'The first number goes across from zero, and the second goes up or down.' },
  whySign: { text: 'Watch the minus signs. Left of zero and below zero are negative.' },
  whyReflectX: { text: 'Flipping across the horizontal axis keeps x the same and flips the sign of y.' },
  whyReflectY: { text: 'Flipping across the vertical axis keeps y the same and flips the sign of x.' },
  commaWord: { text: 'comma' },
  meadowMapLabel: { text: 'Meadow map', silent: 'decorative' },
  planeLabel: { text: 'Meadow coordinate map', silent: 'decorative' },
  choicesLabel: { text: 'Coordinate pairs to choose from', silent: 'decorative' },
});

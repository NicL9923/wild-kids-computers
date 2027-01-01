import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('recipe-ratios', {
  title: { text: 'Recipe ratios' },
  goal: {
    text: 'Scales a recipe up or down in a ratio table by multiplying or dividing both ingredients by the same number.',
    silent: 'parent',
  },
  instruction: { text: 'Keep the recipe tasting the same. Find the missing amount in the table.' },
  finishLine: { text: 'Every batch of the recipe came out balanced.' },
  togetherLine: { text: 'Double or halve a real snack recipe together in the kitchen.' },
  whyAdditive: {
    text: 'Adding the same amount changes the taste. Multiply or divide both ingredients by the same number.',
  },
  whyScaleBoth: {
    text: 'Find what the first ingredient was multiplied or divided by, then do the same to the second.',
  },
  pancakesTitle: { text: 'Pancake batter', silent: 'decorative' },
  pancakesA: { text: 'Cups of milk', silent: 'decorative' },
  pancakesB: { text: 'Eggs', silent: 'decorative' },
  smoothieTitle: { text: 'Berry smoothie', silent: 'decorative' },
  smoothieA: { text: 'Strawberries', silent: 'decorative' },
  smoothieB: { text: 'Bananas', silent: 'decorative' },
  trailMixTitle: { text: 'Trail mix', silent: 'decorative' },
  trailMixA: { text: 'Scoops of peanuts', silent: 'decorative' },
  trailMixB: { text: 'Scoops of berries', silent: 'decorative' },
  lemonadeTitle: { text: 'Honey lemonade', silent: 'decorative' },
  lemonadeA: { text: 'Lemons', silent: 'decorative' },
  lemonadeB: { text: 'Spoons of honey', silent: 'decorative' },
  tableLabel: { text: 'Recipe ratio table', silent: 'decorative' },
  choicesLabel: { text: 'Amounts to choose from', silent: 'decorative' },
});

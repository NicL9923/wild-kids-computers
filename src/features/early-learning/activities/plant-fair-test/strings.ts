import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('plant-fair-test', {
  title: { text: 'Plant fair test' },
  goal: {
    text: 'Plans a fair plant test by changing one variable at a time, predicts what will happen, and reads the result.',
    silent: 'parent',
  },
  instruction: { text: 'Set up Plant B to make a fair test. Change only the one thing we are testing.' },
  predictInstruction: { text: 'What do you think will happen after two weeks? Every prediction is welcome.' },
  concludeInstruction: { text: 'Look at both plants after two weeks. What did this test show?' },
  evalInstruction: { text: 'Check this plant test carefully and pick the answer.' },
  finishLine: { text: 'You ran fair plant tests and used evidence to see what plants need.' },
  togetherLine: { text: 'Sprout two cups of seeds side by side and change only water or sunlight.' },

  plantA: { text: 'Plant A', silent: 'decorative' },
  plantB: { text: 'Plant B', silent: 'decorative' },
  afterTwoWeeks: { text: 'Two weeks later', silent: 'decorative' },
  runTest: { text: 'Run test' },
  cmUnit: { text: 'cm', silent: 'decorative' },
  pairLabel: { text: 'Pair', silent: 'decorative' },
  sameKindNote: { text: 'Same kind of seed in both pots', silent: 'decorative' },
  diffKindNote: { text: 'Bean seed in Pot A, cactus in Pot B', silent: 'decorative' },
  answersLabel: { text: 'Answers to choose from', silent: 'decorative' },
  predictionsLabel: { text: 'Predictions to choose from', silent: 'decorative' },

  'var-light': { text: 'Sunlight' },
  'var-water': { text: 'Water' },
  'var-warmth': { text: 'Warmth' },
  'light-on': { text: 'Sunny window' },
  'light-off': { text: 'Dark box' },
  'water-on': { text: 'Watered' },
  'water-off': { text: 'No water' },
  'warmth-on': { text: 'Warm room' },
  'warmth-off': { text: 'Cold room' },

  // Setup coaching
  noChangeTip: { text: 'Both plants have the same setup. Change only the one thing we are testing.' },
  tooManyTip: { text: 'You changed more than one thing. In a fair test, keep the other things the same.' },
  wrongVarTip: { text: 'Keep the other settings the same and change only the thing in the question.' },
  fairSetupOk: { text: 'That is a fair test. Only one thing changed.' },
  predictionHeard: { text: 'Let us run the test and see what happens after two weeks.' },

  // Predictions
  'pred-a-taller': { text: 'Plant A will be healthier.' },
  'pred-b-taller': { text: 'Plant B will be healthier.' },
  'pred-same': { text: 'Both plants will grow about the same.' },

  // Run scenarios
  'sunlight-beans-q': { text: 'Do bean plants need sunlight to grow green and strong?' },
  'sunlight-beans-a': { text: 'Plants need sunlight to grow green and sturdy.' },
  'sunlight-beans-x': { text: 'Plants only get food from soil, not from light.' },
  'sunlight-beans-y': { text: 'Darkness helps bean leaves grow greener.' },
  'sunlight-beans-why': {
    text: 'The plant in the dark stretched up tall to look for light, but it is thin, pale, and floppy.',
  },

  'water-radish-q': { text: 'Do radish plants need water to grow?' },
  'water-radish-a': { text: 'Radish plants need water to stay upright and grow.' },
  'water-radish-x': { text: 'Sunlight alone is enough with no water at all.' },
  'water-radish-y': { text: 'Dry soil helps radish leaves grow wider.' },
  'water-radish-why': { text: 'Both pots got sunlight and warmth, and only the watered plant grew tall.' },

  'warmth-sprouts-q': { text: 'Do bean sprouts grow taller in a warm room than in a cold room?' },
  'warmth-sprouts-a': { text: 'Warm air helps bean sprouts grow taller than cold air.' },
  'warmth-sprouts-x': { text: 'Cold air makes bean sprouts grow taller than warm air.' },
  'warmth-sprouts-y': { text: 'Temperature makes no difference to bean sprouts.' },
  'warmth-sprouts-why': { text: 'Both pots had sunlight and water, and the warm sprout grew much taller.' },

  'sunlight-sunflower-q': { text: 'Does a young sunflower need sunlight to keep its leaves green?' },
  'sunlight-sunflower-a': { text: 'Sunflowers need sunlight to grow green and sturdy.' },
  'sunlight-sunflower-x': { text: 'Sunflowers turn greener inside a dark box.' },
  'sunlight-sunflower-y': { text: 'Sunflowers eat soil and do not use sunlight.' },
  'sunlight-sunflower-why': {
    text: 'Only sunlight changed. In the dark, the sunflower grew a long, thin stem and pale leaves.',
  },

  'water-clover-q': { text: 'Does meadow clover need water to grow new leaves?' },
  'water-clover-a': { text: 'Clover needs water along with sunlight to grow.' },
  'water-clover-x': { text: 'Clover grows taller when its soil stays completely dry.' },
  'water-clover-y': { text: 'Clover only needs a pot and no water.' },
  'water-clover-why': { text: 'Only water changed, and the dry clover drooped while the watered clover grew.' },

  'warmth-peas-q': { text: 'Do pea plants grow taller in warm air than in cold air?' },
  'warmth-peas-a': { text: 'Pea plants grow taller in warm air than in cold air.' },
  'warmth-peas-x': { text: 'Cold air makes pea plants grow taller than warm air.' },
  'warmth-peas-y': { text: 'Pea plants grow the same at every temperature.' },
  'warmth-peas-why': { text: 'With light and water kept the same, the warm pea plant grew much taller.' },

  // Evaluate / spot-unfair & repeat trials scenarios (ages 9-12)
  'two-changes-q': { text: 'Maya wants to test if plants need water. Is her test fair?' },
  'two-changes-a': { text: 'Not fair: both sunlight and water changed at the same time.' },
  'two-changes-x': { text: 'Fair: both plants stayed in a warm room.' },
  'two-changes-y': { text: 'Not fair: Plant A got too much sunlight.' },
  'two-changes-why': {
    text: 'Because Plant B lost both sunlight and water, Maya cannot tell which change stopped it from growing.',
  },

  'different-plants-q': { text: 'Leo wants to test if plants need sunlight. Is his test fair?' },
  'different-plants-a': { text: 'Not fair: he used two different kinds of plants.' },
  'different-plants-x': { text: 'Fair: only sunlight changed between the pots.' },
  'different-plants-y': { text: 'Not fair: both pots received the same water.' },
  'different-plants-why': {
    text: 'A bean and a cactus grow at different speeds, so a fair test must use the same kind of plant.',
  },

  'fair-water-q': { text: 'Sam is testing whether plants need water. Is his test fair?' },
  'fair-water-a': { text: 'Fair: only water changed, and everything else stayed the same.' },
  'fair-water-x': { text: 'Not fair: both plants should have no water.' },
  'fair-water-y': { text: 'Not fair: both plants are in a sunny window.' },
  'fair-water-why': {
    text: 'Sam kept the plant kind, sunlight, and warmth the same, and changed only water.',
  },

  'two-changes-warmth-q': { text: 'Noor wants to test if plants need warmth. Is her test fair?' },
  'two-changes-warmth-a': { text: 'Not fair: both warmth and water changed at the same time.' },
  'two-changes-warmth-x': { text: 'Fair: both pots are in the sunlight.' },
  'two-changes-warmth-y': { text: 'Not fair: warmth cannot be tested with plants.' },
  'two-changes-warmth-why': {
    text: 'Because the cold plant also got no water, Noor cannot tell whether cold air or lack of water caused the result.',
  },

  'repeat-trials-light-q': {
    text: 'Three pairs of bean plants were tested in sunlight and darkness. What do the results show?',
  },
  'repeat-trials-light-a': { text: 'In all three pairs, the plant in the dark grew a longer stem.' },
  'repeat-trials-light-x': { text: 'Sunlight made no difference to how the plants grew.' },
  'repeat-trials-light-y': { text: 'The plant in the sun grew a longer stem in every pair.' },
  'repeat-trials-light-why': {
    text: 'Stems stretch in the dark to reach for light. Three pairs that match show it was not just one odd seed.',
  },

  'repeat-trials-water-q': {
    text: 'Three pairs of clover pots were tested with water and without water. What do the results show?',
  },
  'repeat-trials-water-a': { text: 'All three pairs show watered clover grew much taller than dry clover.' },
  'repeat-trials-water-x': { text: 'Dry clover grew taller in two of the three pairs.' },
  'repeat-trials-water-y': { text: 'Water had no clear effect across the three pairs.' },
  'repeat-trials-water-why': {
    text: 'Every watered pot reached 11 to 13 centimeters while every dry pot stayed at 3 to 4 centimeters.',
  },
});

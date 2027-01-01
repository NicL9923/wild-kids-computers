import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('meadow-food-chain', {
  title: { text: 'Meadow food chain' },
  goal: {
    text: 'Builds a food chain with arrows pointing to the eater and predicts what changes if one link disappears.',
    silent: 'parent',
  },
  instruction: { text: 'Build the food chain. Each arrow points from the food to the eater.', allow: ['point'] },
  predictInstruction: { text: 'One link disappeared. Predict what happens in the meadow.' },
  arrowHint: { text: 'Each arrow points to the eater', silent: 'decorative', allow: ['point'] },
  removedTag: { text: 'Removed', silent: 'decorative' },
  finishLine: { text: 'You built the meadow food chains and traced how energy moves.' },
  togetherLine: {
    text: 'Spot a plant, a bug, and a bird outside and trace which way the food chain arrows point.',
    allow: ['point'],
  },
  trayLabel: { text: 'Living things to place', silent: 'decorative' },
  slotsLabel: { text: 'Food chain order', silent: 'decorative' },
  answersLabel: { text: 'Predictions to choose from', silent: 'decorative' },
  slot1: { text: 'First link' },
  slot2: { text: 'Second link' },
  slot3: { text: 'Third link' },
  slot4: { text: 'Fourth link' },
  slot5: { text: 'Fifth link' },
  slipInstruction: { text: 'One link in this food chain does not fit. Spot the slip, then fix it.' },
  slipPrompt: { text: 'Look at each arrow from food to eater and find the slip.' },
  slipFixedWhy: { text: 'Now every arrow moves from food to eater in this food chain.' },

  // 1. clover -> caterpillar -> bird (clover removed)
  'clover-caterpillar-bird-q': { text: 'If the clover disappears from the meadow, what happens to the caterpillars?' },
  'clover-caterpillar-bird-a': { text: 'Caterpillars have less food to eat.' },
  'clover-caterpillar-bird-x': { text: 'Caterpillars have much more food to eat.' },
  'clover-caterpillar-bird-y': { text: 'Nothing changes for the caterpillars.' },
  'clover-caterpillar-bird-why': {
    text: 'Caterpillars eat clover leaves, so without clover they lose their food source.',
  },

  // 2. clover -> rabbit -> fox (rabbit removed)
  'clover-rabbit-fox-q': { text: 'If the rabbits disappear from the meadow, what happens to the foxes?' },
  'clover-rabbit-fox-a': { text: 'Foxes have less food and must hunt elsewhere.' },
  'clover-rabbit-fox-x': { text: 'Foxes have more rabbits to catch.' },
  'clover-rabbit-fox-y': { text: 'Foxes start making food from sunlight.' },
  'clover-rabbit-fox-why': {
    text: 'Foxes get energy by eating rabbits, so fewer rabbits means less food for foxes.',
  },

  // 3. clover -> mouse -> owl (clover removed)
  'clover-mouse-owl-q': { text: 'If the clover dries up, what happens to the mice?' },
  'clover-mouse-owl-a': { text: 'Mice have less food to eat.' },
  'clover-mouse-owl-x': { text: 'Mice grow twice as many plants.' },
  'clover-mouse-owl-y': { text: 'Mice do not need plants for food.' },
  'clover-mouse-owl-why': {
    text: 'Mice depend on meadow plants like clover for food, so losing clover leaves them hungry.',
  },

  // 4. flower -> bee -> frog (bee removed)
  'flower-bee-frog-q': { text: 'If the bees disappear from the pond edge, what happens to the frogs?' },
  'flower-bee-frog-a': { text: 'Frogs have fewer insects to catch.' },
  'flower-bee-frog-x': { text: 'Frogs have more bees to eat.' },
  'flower-bee-frog-y': { text: 'Nothing changes for any animal in the chain.' },
  'flower-bee-frog-why': {
    text: 'Frogs catch flying insects for food, so losing bees removes one of their food sources.',
  },

  // 5. clover -> caterpillar -> frog -> snake (caterpillar removed)
  'clover-caterpillar-frog-snake-q': { text: 'If the caterpillars disappear, what happens to the clover plants?' },
  'clover-caterpillar-frog-snake-a': { text: 'More clover grows because fewer bugs eat it.' },
  'clover-caterpillar-frog-snake-x': { text: 'All the clover disappears right away.' },
  'clover-caterpillar-frog-snake-y': { text: 'Frogs have more caterpillars to eat.' },
  'clover-caterpillar-frog-snake-why': {
    text: 'Without caterpillars chewing the leaves, more clover can grow while frogs lose a food source.',
  },

  // 6. clover -> mouse -> snake -> eagle (snake removed)
  'clover-mouse-snake-eagle-q': { text: 'If the snakes leave the meadow, what happens to the eagles?' },
  'clover-mouse-snake-eagle-a': { text: 'Eagles have less food in this chain.' },
  'clover-mouse-snake-eagle-x': { text: 'Eagles have more snakes to catch.' },
  'clover-mouse-snake-eagle-y': { text: 'Clover stops using sunlight to grow.' },
  'clover-mouse-snake-eagle-why': {
    text: 'Eagles hunt snakes here, so losing snakes means less energy reaches the eagles.',
  },

  // 7. leaf -> snail -> frog -> owl (frog removed)
  'leaf-snail-frog-owl-q': { text: 'If the frogs leave the pond, what happens to the snails at first?' },
  'leaf-snail-frog-owl-a': { text: 'More snails survive because fewer frogs eat them.' },
  'leaf-snail-frog-owl-x': { text: 'Snails disappear right away with no food.' },
  'leaf-snail-frog-owl-y': { text: 'Owls have more frogs to hunt.' },
  'leaf-snail-frog-owl-why': {
    text: 'Frogs eat snails, so with fewer frogs around, more snails can survive at first.',
  },

  // 8. sun -> clover -> rabbit -> fox (fox removed)
  'sun-clover-rabbit-fox-q': { text: 'If the foxes leave the meadow, what happens to the rabbits at first?' },
  'sun-clover-rabbit-fox-a': { text: 'More rabbits survive, so their group grows.' },
  'sun-clover-rabbit-fox-x': { text: 'All the rabbits disappear right away.' },
  'sun-clover-rabbit-fox-y': { text: 'The clover stops needing sunlight.' },
  'sun-clover-rabbit-fox-why': {
    text: 'With no foxes hunting them, more rabbits survive at first and eat more clover.',
  },

  // 9. sun -> clover -> caterpillar -> bird -> fox (caterpillar removed)
  'sun-clover-caterpillar-bird-fox-q': {
    text: 'If the caterpillars disappear, how does that affect both clover and birds?',
  },
  'sun-clover-caterpillar-bird-fox-a': { text: 'More clover grows, while birds have less food.' },
  'sun-clover-caterpillar-bird-fox-x': { text: 'Clover dies off, while birds get more food.' },
  'sun-clover-caterpillar-bird-fox-y': { text: 'Only the sun changes in the meadow.' },
  'sun-clover-caterpillar-bird-fox-why': {
    text: 'Removing a middle link lets its food (clover) grow more while leaving its eater (birds) with less food.',
  },

  // 10. clover -> caterpillar -> frog -> snake -> owl (snake removed)
  'clover-caterpillar-frog-snake-owl-q': {
    text: 'If the snakes disappear, how does that affect both frogs and owls?',
  },
  'clover-caterpillar-frog-snake-owl-a': { text: 'More frogs survive at first, while owls have less food.' },
  'clover-caterpillar-frog-snake-owl-x': { text: 'Frogs run out of air, while owls find more snakes.' },
  'clover-caterpillar-frog-snake-owl-y': { text: 'Neither frogs nor owls are affected.' },
  'clover-caterpillar-frog-snake-owl-why': {
    text: 'Without snakes eating them, more frogs survive at first, while owls lose a prey animal.',
  },
});

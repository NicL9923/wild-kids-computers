import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('life-cycles', {
  title: { text: 'Life cycles' },
  goal: {
    text: 'Puts the stages of living things in order and compares how two life cycles work.',
    silent: 'parent',
  },
  instruction: { text: 'Put the stages of this life cycle in order.' },
  instructionLoop: { text: 'Follow the arrows and put the next stages in order around the loop.' },
  instructionCompare: { text: 'Look at both life cycles and answer the question.' },
  finishLine: { text: 'You put the life cycles in order and saw how living things grow.' },
  togetherLine: { text: 'Plant a bean seed in a damp paper towel and watch it sprout over a week.' },
  trayLabel: { text: 'Stages to place', silent: 'decorative' },
  slotsLabel: { text: 'Life cycle order', silent: 'decorative' },
  answersLabel: { text: 'Answers to choose from', silent: 'decorative' },
  slot1: { text: 'First stage' },
  slot2: { text: 'Second stage' },
  slot3: { text: 'Third stage', speech: 'The third stage' },
  slot4: { text: 'Fourth stage' },
  slot5: { text: 'Fifth stage' },

  'cycle-butterfly': { text: 'Butterfly' },
  'cycle-frog': { text: 'Frog' },
  'cycle-sunflower': { text: 'Sunflower' },
  'cycle-chicken': { text: 'Chicken' },
  'cycle-ladybug': { text: 'Ladybug' },
  'cycle-apple-tree': { text: 'Apple tree' },

  'stage-butterfly-eggs': { text: 'Eggs on a leaf' },
  'stage-caterpillar': { text: 'Caterpillar' },
  'stage-chrysalis': { text: 'Chrysalis' },
  'stage-butterfly': { text: 'Butterfly' },
  'stage-frog-eggs': { text: 'Frog eggs' },
  'stage-tadpole': { text: 'Tadpole' },
  'stage-froglet': { text: 'Froglet' },
  'stage-frog': { text: 'Adult frog' },
  'stage-seeds': { text: 'Seed' },
  'stage-sprout': { text: 'Sprout' },
  'stage-leafy-stem': { text: 'Leafy stem' },
  'stage-sunflower': { text: 'Sunflower' },
  'stage-seed-pod': { text: 'Ripe seeds' },
  'stage-egg': { text: 'Egg' },
  'stage-chicken': { text: 'Hen' },
  'stage-ladybug-eggs': { text: 'Ladybug eggs' },
  'stage-ladybug-larva': { text: 'Larva' },
  'stage-ladybug-pupa': { text: 'Pupa' },
  'stage-ladybug': { text: 'Adult ladybug' },
  'stage-tree': { text: 'Apple tree' },
  'stage-blossoms': { text: 'Blossoms' },
  'stage-apple': { text: 'Ripe apple' },

  // Comparisons for ages 9 to 12
  'butterfly-frog-chrysalis-q': {
    text: 'Which stage happens in a butterfly life cycle, but not in a frog life cycle?',
  },
  'butterfly-frog-chrysalis-a': { text: 'Resting inside a chrysalis' },
  'butterfly-frog-chrysalis-x': { text: 'Starting from an egg' },
  'butterfly-frog-chrysalis-y': { text: 'Growing into an adult' },
  'butterfly-frog-chrysalis-why': {
    text: 'A butterfly forms a chrysalis to transform, while a frog changes from tadpole to froglet in water.',
  },

  'butterfly-frog-alike-q': { text: 'How are the butterfly and frog life cycles alike?' },
  'butterfly-frog-alike-a': { text: 'Both start as eggs and change body shape as they grow.' },
  'butterfly-frog-alike-x': { text: 'Both swim underwater with tails as young.' },
  'butterfly-frog-alike-y': { text: 'Both spin a silk cocoon on a branch.' },
  'butterfly-frog-alike-why': {
    text: 'Both butterflies and frogs hatch from eggs and go through big body changes called metamorphosis.',
  },

  'frog-chicken-water-q': { text: 'Where does a young tadpole live compared with a baby chick?' },
  'frog-chicken-water-a': { text: 'A tadpole lives in water, while a chick lives on land.' },
  'frog-chicken-water-x': { text: 'Both swim underwater with gills.' },
  'frog-chicken-water-y': { text: 'Both hatch inside a dry nest in a tree.' },
  'frog-chicken-water-why': {
    text: 'Tadpoles breathe underwater with gills, while chicks hatch on land and breathe air right away.',
  },

  'butterfly-ladybug-pupa-q': { text: 'Which four stages do both a butterfly and a ladybug go through?' },
  'butterfly-ladybug-pupa-a': { text: 'Egg, larva, pupa, and adult' },
  'butterfly-ladybug-pupa-x': { text: 'Seed, sprout, stem, and flower' },
  'butterfly-ladybug-pupa-y': { text: 'Egg, tadpole, froglet, and adult' },
  'butterfly-ladybug-pupa-why': {
    text: 'Both insects go through egg, larva, pupa, and adult. A butterfly pupa is called a chrysalis.',
  },

  'sunflower-apple-seeds-q': { text: 'What do both a sunflower and an apple tree make to start new plants?' },
  'sunflower-apple-seeds-a': { text: 'Seeds' },
  'sunflower-apple-seeds-x': { text: 'Tadpoles' },
  'sunflower-apple-seeds-y': { text: 'Chrysalises' },
  'sunflower-apple-seeds-why': {
    text: 'Both flowering plants make seeds that can sprout into new plants when they get water and warmth.',
  },

  'butterfly-sunflower-restart-q': { text: 'How does a sunflower cycle start over after the flower blooms?' },
  'butterfly-sunflower-restart-a': { text: 'The flower makes ripe seeds that can sprout.' },
  'butterfly-sunflower-restart-x': { text: 'The flower turns into a chrysalis.' },
  'butterfly-sunflower-restart-y': { text: 'The flower lays soft eggs in a pond.' },
  'butterfly-sunflower-restart-why': {
    text: 'After a sunflower blooms, it forms ripe seeds that drop to the soil and can grow into new sprouts.',
  },

  'chicken-ladybug-young-q': {
    text: 'Which young animal looks much like a small version of its parent right after hatching?',
  },
  'chicken-ladybug-young-a': { text: 'A chick looks much like a small chicken.' },
  'chicken-ladybug-young-x': { text: 'A ladybug larva looks just like a round red ladybug.' },
  'chicken-ladybug-young-y': { text: 'Neither one hatches from an egg.' },
  'chicken-ladybug-young-why': {
    text: 'A newly hatched chick already has a beak, wings, and two legs, while a ladybug larva looks very different from the adult.',
  },

  'frog-ladybug-tail-q': { text: 'Which animal grows legs and absorbs its tail as it becomes an adult?' },
  'frog-ladybug-tail-a': { text: 'The frog' },
  'frog-ladybug-tail-x': { text: 'The ladybug' },
  'frog-ladybug-tail-y': { text: 'Both animals' },
  'frog-ladybug-tail-why': {
    text: 'A frog starts as a swimming tadpole with a tail, grows legs as a froglet, and absorbs its tail as it becomes an adult.',
  },

  'butterfly-chicken-chrysalis-q': { text: 'What is true about a butterfly chrysalis?' },
  'butterfly-chicken-chrysalis-a': { text: 'It is the butterfly pupa shell itself, not a silk cocoon.' },
  'butterfly-chicken-chrysalis-x': { text: 'It is a silk cocoon spun around a hen egg.' },
  'butterfly-chicken-chrysalis-y': { text: 'Both butterflies and chickens build a chrysalis.' },
  'butterfly-chicken-chrysalis-why': {
    text: 'A butterfly forms a smooth chrysalis from its own outer shell, whereas many moths spin a silk cocoon around themselves.',
  },

  'sunflower-frog-first-growth-q': { text: 'Which stage is the first to grow from a sunflower seed?' },
  'sunflower-frog-first-growth-a': { text: 'A sprout' },
  'sunflower-frog-first-growth-x': { text: 'A tadpole' },
  'sunflower-frog-first-growth-y': { text: 'A froglet' },
  'sunflower-frog-first-growth-why': {
    text: 'A seed grows into a sprout, while a frog egg hatches into a swimming tadpole.',
  },

  'apple-chicken-flowers-q': { text: 'Which life cycle has blossoms before new seeds form inside fruit?' },
  'apple-chicken-flowers-a': { text: 'The apple tree' },
  'apple-chicken-flowers-x': { text: 'The chicken' },
  'apple-chicken-flowers-y': { text: 'Neither one' },
  'apple-chicken-flowers-why': {
    text: 'Apple trees bloom with blossoms that develop into apples holding seeds inside.',
  },

  'frog-sunflower-loop-q': { text: 'What do both the frog and sunflower life cycles have in common?' },
  'frog-sunflower-loop-a': { text: 'Each adult makes eggs or seeds that begin a new loop.' },
  'frog-sunflower-loop-x': { text: 'Both need gills to breathe underwater.' },
  'frog-sunflower-loop-y': { text: 'Both grow tall flowers with yellow petals.' },
  'frog-sunflower-loop-why': {
    text: 'Every life cycle repeats: adult frogs lay eggs, and sunflowers make ripe seeds for the next generation.',
  },
});

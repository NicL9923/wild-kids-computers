import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

/**
 * Original 4- to 6-page decodable stories for ages 6 to 8, ordered by the shared phonics steps
 * in `reading/phonics.ts`. Every single page sentence is checked by unit tests to ensure it uses
 * only spellings taught up to `phonicsStep` (plus `LEARNED_EXCEPTIONS`).
 *
 * Levels 1 to 4 (tiers 1-4): read page by page, then answer one comprehension question.
 * Levels 5 and 6 (tiers 5-6): read page by page, put 3 story pictures in order (first, next,
 * last), then answer a "why" question.
 */

export interface StoryPage {
  readonly picture: EmojiId;
  readonly text: string;
}

export interface StoryOrderCard {
  readonly id: 'first' | 'next' | 'last';
  readonly picture: EmojiId;
  readonly label: string;
}

export interface StoryQuestion {
  readonly prompt: string;
  readonly answer: string;
  readonly wrong1: string;
  readonly wrong2: string;
  readonly why: string;
}

export interface DecodableStory {
  readonly id: string;
  readonly difficulty: 1 | 2 | 3 | 4 | 5 | 6;
  readonly phonicsStep: number;
  readonly title: string;
  readonly pages: readonly StoryPage[];
  /** Present on levels 5 and 6: three events to place in First, Next, Last order. */
  readonly orderCards?: readonly [StoryOrderCard, StoryOrderCard, StoryOrderCard];
  readonly question: StoryQuestion;
}

export const STORIES: readonly DecodableStory[] = [
  // Level 1 (Step 7: CVC and simple blends, 4 pages)
  {
    id: 'sam-and-the-cat',
    difficulty: 1,
    phonicsStep: 7,
    title: 'Sam and the cat',
    pages: [
      { picture: 'boy', text: 'Sam sat on a big mat.' },
      { picture: 'cat', text: 'A tan cat ran up to him.' },
      { picture: 'hand', text: 'Sam did pet the soft cat.' },
      { picture: 'sleeping', text: 'The cat had a nap on the mat.' },
    ],
    question: {
      prompt: 'What did the cat do at the end?',
      answer: 'It had a nap on the mat.',
      wrong1: 'It ran into a red van.',
      wrong2: 'It hid under a bed.',
      why: 'The last page says the cat had a nap on the mat.',
    },
  },
  {
    id: 'red-bus-trip',
    difficulty: 1,
    phonicsStep: 7,
    title: 'The red bus',
    pages: [
      { picture: 'bus', text: 'Ben got on a red bus.' },
      { picture: 'mountain', text: 'The bus went up a big hill.' },
      { picture: 'dog', text: 'Ben met a pup at the bus stop.' },
      { picture: 'park', text: 'Ben and the pup ran in the sun.' },
    ],
    question: {
      prompt: 'Who did Ben meet at the bus stop?',
      answer: 'A pup',
      wrong1: 'A pig',
      wrong2: 'A fox',
      why: 'The story says Ben met a pup at the bus stop.',
    },
  },
  {
    id: 'frog-in-the-mud',
    difficulty: 1,
    phonicsStep: 7,
    title: 'Frog on a log',
    pages: [
      { picture: 'frog', text: 'A frog sat on a wet log.' },
      { picture: 'log', text: 'The frog did a big hop.' },
      { picture: 'water-drop', text: 'Plop, the frog fell in the mud.' },
      { picture: 'sun', text: 'The frog sat in the sun to rest.' },
    ],
    question: {
      prompt: 'Where did the frog land after its hop?',
      answer: 'In the mud',
      wrong1: 'In a box',
      wrong2: 'On a van',
      why: 'The story says the frog fell in the mud.',
    },
  },

  // Level 2 (Step 8: digraphs sh, ch, th, ck, 4 pages)
  {
    id: 'duck-at-the-pond',
    difficulty: 2,
    phonicsStep: 8,
    title: 'Duck at the pond',
    pages: [
      { picture: 'duck', text: 'A duck sat on a flat rock.' },
      { picture: 'water-drop', text: 'The duck did a dip in the pond.' },
      { picture: 'fish', text: 'A red fish swam past the duck.' },
      { picture: 'nest', text: 'The duck went back to its nest.' },
    ],
    question: {
      prompt: 'What swam past the duck in the pond?',
      answer: 'A red fish',
      wrong1: 'A big crab',
      wrong2: 'A black ship',
      why: 'The story says a red fish swam past the duck.',
    },
  },
  {
    id: 'chick-in-the-shed',
    difficulty: 2,
    phonicsStep: 8,
    title: 'Chick in the shed',
    pages: [
      { picture: 'chick', text: 'A chick ran into the shed.' },
      { picture: 'backpack', text: 'It ran up to a big cloth sack.' },
      { picture: 'thinking-face', text: 'The chick hid in the sack.' },
      { picture: 'chicken', text: 'Then the hen led the chick back.' },
    ],
    question: {
      prompt: 'Where did the chick hide?',
      answer: 'In a cloth sack',
      wrong1: 'In a red truck',
      wrong2: 'On a thick shell',
      why: 'The story says the chick hid in the sack.',
    },
  },
  {
    id: 'ship-in-the-bath',
    difficulty: 2,
    phonicsStep: 8,
    title: 'Ship in the bath',
    pages: [
      { picture: 'ship', text: 'Pat put a ship in the bath.' },
      { picture: 'wave', text: 'The ship went fast on the bath.' },
      { picture: 'bubbles', text: 'A big splash hit the bath mat.' },
      { picture: 'sponge', text: 'Pat got a cloth and did a mop.' },
    ],
    question: {
      prompt: 'What did Pat use after the splash?',
      answer: 'A cloth to mop it up',
      wrong1: 'A big lock on the tub',
      wrong2: 'A shell from the sand',
      why: 'Pat got a cloth and mopped up the splash.',
    },
  },

  // Level 3 (Step 9: final-e a_e, i_e, o_e, u_e, 5 pages)
  {
    id: 'kate-and-the-kite',
    difficulty: 3,
    phonicsStep: 9,
    title: 'Kate and the kite',
    pages: [
      { picture: 'girl', text: 'Kate made a big red kite.' },
      { picture: 'kite', text: 'She ran with it to the lake.' },
      { picture: 'wind', text: 'A fast gust of wind came up.' },
      { picture: 'sun', text: 'The kite went up in the wind.' },
      { picture: 'happy-face', text: 'Kate had a wide smile.' },
    ],
    question: {
      prompt: 'Where did Kate take her red kite?',
      answer: 'To the lake',
      wrong1: 'Into a cave',
      wrong2: 'To a pine cone',
      why: 'The story says Kate ran with her kite to the lake.',
    },
  },
  {
    id: 'mike-and-his-bike',
    difficulty: 3,
    phonicsStep: 9,
    title: 'Mike and his bike',
    pages: [
      { picture: 'bike', text: 'Mike got on his red bike.' },
      { picture: 'pine-tree', text: 'He rode past a tall pine.' },
      { picture: 'dog', text: 'A dog ran beside the lane.' },
      { picture: 'stop-sign', text: 'Mike made a safe stop at the gate.' },
      { picture: 'bone', text: 'He gave the dog a big bone.' },
    ],
    question: {
      prompt: 'What did Mike give the dog at the gate?',
      answer: 'A big bone',
      wrong1: 'A red rose',
      wrong2: 'A round plate',
      why: 'The last page says Mike gave the dog a big bone.',
    },
  },
  {
    id: 'june-and-the-flute',
    difficulty: 3,
    phonicsStep: 9,
    title: 'June and the flute',
    pages: [
      { picture: 'rock', text: 'June sat on a flat stone.' },
      { picture: 'flute', text: 'She had a fine flute in a case.' },
      { picture: 'music-note', text: 'June made a soft tune on the flute.' },
      { picture: 'frog', text: 'A frog sat close to the stone.' },
      { picture: 'happy-face', text: 'The frog did a hop to the tune.' },
    ],
    question: {
      prompt: 'What came close when June made a tune?',
      answer: 'A frog',
      wrong1: 'A snake',
      wrong2: 'A whale',
      why: 'The story says a frog sat close and hopped to the tune.',
    },
  },

  // Level 4 (Step 10: vowel teams ai, ee, ea, oa, oo, 5 pages)
  {
    id: 'snail-in-the-rain',
    difficulty: 4,
    phonicsStep: 10,
    title: 'Snail in the rain',
    pages: [
      { picture: 'snail', text: 'A snail sat on a green leaf.' },
      { picture: 'rain', text: 'Rain fell on the tall tree.' },
      { picture: 'rock', text: 'The snail crept to a flat rock.' },
      { picture: 'sun', text: 'The sun came back at noon.' },
      { picture: 'leaf', text: 'The snail ate a sweet green leaf.' },
    ],
    question: {
      prompt: 'When did the sun return?',
      answer: 'At noon',
      wrong1: 'At moon rise',
      wrong2: 'Before the rain',
      why: 'The story says the sun came back at noon.',
    },
  },
  {
    id: 'goat-on-a-boat',
    difficulty: 4,
    phonicsStep: 10,
    title: 'Goat on a boat',
    pages: [
      { picture: 'goat', text: 'A goat got on a sailboat.' },
      { picture: 'sailboat', text: 'The boat went on the deep lake.' },
      { picture: 'seal', text: 'A seal swam next to the boat.' },
      { picture: 'coat', text: 'The goat had a neat green coat.' },
      { picture: 'moon', text: 'They rode back to the dock at dusk.' },
    ],
    question: {
      prompt: 'Which animal swam next to the boat?',
      answer: 'A seal',
      wrong1: 'A bee',
      wrong2: 'A toad',
      why: 'The story says a seal swam next to the boat.',
    },
  },
  {
    id: 'bee-in-the-tree',
    difficulty: 4,
    phonicsStep: 10,
    title: 'Bee in the tree',
    pages: [
      { picture: 'bee', text: 'A bee sat on a sweet peach.' },
      { picture: 'tree', text: 'It went back to the oak tree.' },
      { picture: 'sparkles', text: 'The bee did a spin to tell the hive.' },
      { picture: 'flower', text: 'Ten bees came to the sweet tree.' },
      { picture: 'honey', text: 'Soon the hive had lots of food.' },
    ],
    question: {
      prompt: 'What did the first bee find?',
      answer: 'A sweet peach',
      wrong1: 'A green bean',
      wrong2: 'A cool spoon',
      why: 'The first page says the bee sat on a sweet peach.',
    },
  },

  // Level 5 (Step 12: ng, wh, ay, igh, ow, ou, oi — 5-6 pages + order cards + why question)
  {
    id: 'owl-in-the-night',
    difficulty: 5,
    phonicsStep: 12,
    title: 'Owl in the night',
    pages: [
      { picture: 'owl', text: 'An owl sat high in a pine tree.' },
      { picture: 'full-moon', text: 'The bright moon lit up the night.' },
      { picture: 'fox', text: 'A brown fox ran out on the ground.' },
      { picture: 'feather', text: 'The owl slid down on soft wings.' },
      { picture: 'rock', text: 'The fox hid in a deep hole.' },
    ],
    orderCards: [
      { id: 'first', picture: 'owl', label: 'The owl sat high in a pine tree.' },
      { id: 'next', picture: 'fox', label: 'A brown fox ran on the ground.' },
      { id: 'last', picture: 'rock', label: 'The fox hid in a deep hole.' },
    ],
    question: {
      prompt: 'Why did the owl slide down from the tree?',
      answer: 'It spotted the brown fox on the ground.',
      wrong1: 'It wanted to sleep in a hole.',
      wrong2: 'The bright moon went out.',
      why: 'The owl came down right after the brown fox ran onto the ground.',
    },
  },
  {
    id: 'jay-and-the-cloud',
    difficulty: 5,
    phonicsStep: 12,
    title: 'Jay and the rain cloud',
    pages: [
      { picture: 'sailboat', text: 'Jay went out to play with a boat.' },
      { picture: 'cloud', text: 'A gray cloud hid the bright sun.' },
      { picture: 'rain', text: 'Loud rain came down on the ground.' },
      { picture: 'house', text: 'Jay ran into the shed to stay out of the rain.' },
      { picture: 'sun', text: 'Soon the sun came back out.' },
      { picture: 'happy-face', text: 'Jay went back to play on the pond.' },
    ],
    orderCards: [
      { id: 'first', picture: 'cloud', label: 'A gray cloud hid the sun.' },
      { id: 'next', picture: 'house', label: 'Jay ran into the shed.' },
      { id: 'last', picture: 'sun', label: 'The sun came back out.' },
    ],
    question: {
      prompt: 'Why did Jay run into the shed?',
      answer: 'To stay out of the loud rain.',
      wrong1: 'To look for a lost toy.',
      wrong2: 'To paint his red boat gray.',
      why: 'Loud rain came down, so Jay ran into the shed to stay out of it.',
    },
  },
  {
    id: 'whale-in-the-bay',
    difficulty: 5,
    phonicsStep: 12,
    title: 'Whale in the bay',
    pages: [
      { picture: 'whale', text: 'A big white whale swam in the bay.' },
      { picture: 'music-note', text: 'It sang a long, deep song.' },
      { picture: 'sailboat', text: 'A boat came out on the waves.' },
      { picture: 'wave', text: 'The whale gave a loud splash with its tail.' },
      { picture: 'clapping-hands', text: 'Kids on the boat clapped and grinned.' },
    ],
    orderCards: [
      { id: 'first', picture: 'whale', label: 'A white whale swam in the bay.' },
      { id: 'next', picture: 'wave', label: 'The whale gave a loud splash.' },
      { id: 'last', picture: 'clapping-hands', label: 'Kids on the boat clapped.' },
    ],
    question: {
      prompt: 'Why did the kids on the boat clap?',
      answer: 'The whale gave a big splash with its tail.',
      wrong1: 'The boat got stuck in the mud.',
      wrong2: 'A cloud hid the bay.',
      why: 'The kids clapped right after the whale splashed with its tail.',
    },
  },

  // Level 6 (Step 13: ar, or, er — 6 pages + order cards + why question)
  {
    id: 'farmer-at-the-barn',
    difficulty: 6,
    phonicsStep: 13,
    title: 'Morning at the barn',
    pages: [
      { picture: 'farmer', text: 'A farmer woke up in the dark.' },
      { picture: 'tractor', text: 'He went to the red barn with a cart.' },
      { picture: 'dog', text: 'The farm dog barked at the gate.' },
      { picture: 'corn', text: 'He gave corn to the hens and ducks.' },
      { picture: 'seedling', text: 'Then he went to the garden to dig.' },
      { picture: 'sun', text: 'By noon, his hard morning job was done.' },
    ],
    orderCards: [
      { id: 'first', picture: 'farmer', label: 'The farmer woke up in the dark.' },
      { id: 'next', picture: 'corn', label: 'He gave corn to the hens and ducks.' },
      { id: 'last', picture: 'seedling', label: 'He went to the garden to dig.' },
    ],
    question: {
      prompt: 'Why did the farmer bring a cart to the barn?',
      answer: 'To carry corn and tools for farm work.',
      wrong1: 'To race the farm dog down the road.',
      wrong2: 'To take a nap in the dark.',
      why: 'He brought the cart to feed the hens and ducks and work in the garden.',
    },
  },
  {
    id: 'storm-at-the-park',
    difficulty: 6,
    phonicsStep: 13,
    title: 'Storm at the park',
    pages: [
      { picture: 'park', text: 'Sam and Kim went to the park.' },
      { picture: 'storm', text: 'A dark storm came from the north.' },
      { picture: 'wind', text: 'Hard wind shook the fern and the trees.' },
      { picture: 'house', text: 'They ran under the porch roof to stay safe.' },
      { picture: 'sun', text: 'When the storm passed, a bright sun came out.' },
      { picture: 'frog', text: 'They found a wet frog by the park path.' },
    ],
    orderCards: [
      { id: 'first', picture: 'storm', label: 'A dark storm came from the north.' },
      { id: 'next', picture: 'house', label: 'Sam and Kim ran under the porch roof.' },
      { id: 'last', picture: 'frog', label: 'They found a wet frog by the path.' },
    ],
    question: {
      prompt: 'Why did Sam and Kim run under the porch roof?',
      answer: 'To stay safe from the dark storm and wind.',
      wrong1: 'To look for a green frog in the shade.',
      wrong2: 'To eat corn at a picnic.',
      why: 'A dark storm and hard wind came, so they went under the roof to stay safe.',
    },
  },
  {
    id: 'otter-in-the-river',
    difficulty: 6,
    phonicsStep: 13,
    title: 'Otter in the river',
    pages: [
      { picture: 'otter', text: 'An otter swam in the cold river.' },
      { picture: 'water-drop', text: 'It went under the dark river to hunt.' },
      { picture: 'shell', text: 'The otter found a hard shell on a rock.' },
      { picture: 'rock', text: 'It tapped the shell on a flat stone to crack it.' },
      { picture: 'fish', text: 'A silver fish swam past its tail.' },
      { picture: 'sleeping', text: 'Then the otter had a nap on the warm bank.' },
    ],
    orderCards: [
      { id: 'first', picture: 'otter', label: 'The otter went under the river to hunt.' },
      { id: 'next', picture: 'shell', label: 'It cracked a hard shell on a stone.' },
      { id: 'last', picture: 'sleeping', label: 'It had a nap on the warm bank.' },
    ],
    question: {
      prompt: 'Why did the otter tap the shell on a flat stone?',
      answer: 'To crack the hard shell open.',
      wrong1: 'To make a loud song for the fish.',
      wrong2: 'To build a fort in the river.',
      why: 'The story says the otter tapped the shell on a stone to crack it.',
    },
  },
];

export type StoryId = (typeof STORIES)[number]['id'];

export function storyById(id: string): DecodableStory {
  const found = STORIES.find((story) => story.id === id);
  if (found === undefined) throw new RangeError(`Unknown short story "${id}".`);
  return found;
}

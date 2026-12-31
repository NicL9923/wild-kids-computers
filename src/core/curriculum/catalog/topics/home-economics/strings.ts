import { defineStrings } from '../../../../strings/defineStrings.ts';
import { topicStringSpecs } from '../../buildTopic.ts';
import { topicSchema, type RawTopicInput } from '../../schema.ts';

// IDs belong to saved progress. Keep them stable when editing a lesson or changing its order.
export const topic = topicSchema.parse({
  id: 'home-economics',
  title: 'Home economics',
  icon: 'icon-spool',
  lessons: [
    {
      id: 'match-socks-band-3-5',
      band: 'band-3-5',
      title: 'Sock pairs',
      demoIcon: 'sock-pair',
      demo: 'I put a striped sock with another striped sock. They make a pair.',
      doIt: {
        kind: 'place',
        prompt: 'Match each sock with its pair.',
        items: [
          {
            id: 'stripe',
            icon: 'sock-stripe',
            label: 'Striped sock',
            fits: ['pair-stripe'],
          },
          {
            id: 'dot',
            icon: 'sock-dot',
            label: 'Dotted sock',
            fits: ['pair-dot'],
          },
          {
            id: 'heart',
            icon: 'sock-heart',
            label: 'Heart sock',
            fits: ['pair-heart'],
          },
        ],
        targets: [
          {
            id: 'pair-stripe',
            icon: 'sock-stripe',
            label: 'Striped pair',
            capacity: 1,
          },
          {
            id: 'pair-dot',
            icon: 'sock-dot',
            label: 'Dotted pair',
            capacity: 1,
          },
          {
            id: 'pair-heart',
            icon: 'sock-heart',
            label: 'Heart pair',
            capacity: 1,
          },
        ],
      },
      because: 'A pair means two that go together.',
      practice: 'Find two socks that match. Fold them together.',
    },
    {
      id: 'sewing-band-6-8',
      band: 'band-6-8',
      title: 'A running stitch',
      demoIcon: 'icon-spool',
      demo: 'A running stitch goes in and out of the holes, switching direction every time. It makes little dashes.',
      question: 'The thread just came up. Which way next?',
      choices: [
        ['arrow-up', 'Up'],
        ['arrow-down', 'Down'],
        ['arrow-left-right', 'Sideways'],
      ],
      answer: 1,
      because: 'A running stitch goes up, then down, again and again.',
      practice: 'Ask a grown-up for a card with holes. Weave a shoelace up and down through them together.',
    },
    {
      id: 'household-budget-band-9-12',
      band: 'band-9-12',
      title: 'Household budget',
      demoIcon: 'icon-wallet',
      demo: 'We have twenty dollars for supplies. We need twelve for soap and towels. That leaves eight for other things.',
      question: 'What is the most we could set aside for repairs?',
      choices: [
        ['digit-8', 'Eight'],
        ['digit-9', 'Nine'],
        ['digit-7', 'Seven'],
      ],
      answer: 0,
      because: 'Twenty minus twelve leaves eight dollars.',
      practice: 'Plan a pretend supply list. Price the needs first, then share what the budget leaves.',
    },
    {
      id: 'repair-plan-band-9-12',
      band: 'band-9-12',
      title: 'Plan a repair',
      demoIcon: 'hammer',
      demo: 'A drawer needs a new handle. A grown-up removes the old one. I measure between the screw holes to find a match.',
      question: 'Which tool measures the gap?',
      choices: [
        ['paintbrush', 'A brush'],
        ['ruler', 'A ruler'],
        ['hammer', 'A hammer'],
      ],
      answer: 1,
      because: 'A ruler has marks that show how long a gap is.',
      practice: 'Draw two screw holes on paper. Measure between their centers. Make a paper handle that fits.',
      paint: 'blank',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-home-economics', topicStringSpecs(topic));

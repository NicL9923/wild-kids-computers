import { defineStrings } from '../../../../strings/defineStrings.ts';
import { topicStringSpecs } from '../../buildTopic.ts';
import { topicSchema, type RawTopicInput } from '../../schema.ts';

// IDs belong to saved progress. Keep them stable when editing a lesson or changing its order.
export const topic = topicSchema.parse({
  id: 'practical-life',
  title: 'Practical life',
  icon: 'bowl',
  lessons: [
    {
      id: 'wipe-spill-band-3-5',
      band: 'band-3-5',
      title: 'A little spill',
      demoIcon: 'water-drop',
      demo: 'Water spilled on my table. I soak it up with a cloth.',
      question: 'What soaks up water?',
      choices: [
        ['spoon', 'A spoon'],
        ['sponge', 'A sponge'],
        ['balloon', 'A balloon'],
      ],
      answer: 1,
      because: 'A sponge has little holes that soak up water.',
      practice: 'With a grown-up, wipe a few drops of water off the table.',
    },
    {
      id: 'laptop-care-band-3-5',
      band: 'band-3-5',
      title: 'Take care of a laptop',
      demoIcon: 'laptop',
      demo: 'I wash my hands first. I keep my drink on another table. I close the lid gently.',
      doIt: {
        kind: 'place',
        prompt: 'Put each thing on the right table.',
        items: [
          {
            id: 'laptop',
            icon: 'laptop',
            label: 'Laptop',
            fits: ['laptop-table'],
          },
          {
            id: 'cup',
            icon: 'cup-picnic',
            label: 'Drink',
            fits: ['snack-table'],
          },
          {
            id: 'apple',
            icon: 'apple',
            label: 'Snack',
            fits: ['snack-table'],
          },
        ],
        targets: [
          {
            id: 'laptop-table',
            icon: 'desk-laptop',
            label: 'Laptop table',
            capacity: 1,
          },
          {
            id: 'snack-table',
            icon: 'table-snack',
            label: 'Snack table',
            capacity: 2,
          },
        ],
      },
      because: 'Drinks can spill. Keep them on another table.',
      practice: 'With a grown-up, pick a safe spot for drinks. Keep them away.',
    },
    {
      id: 'stove-safety-band-6-8',
      band: 'band-6-8',
      title: 'Room to cook',
      demoIcon: 'icon-cooking-pot',
      demo: 'I help at a table. I stay at least three feet from a hot stove.',
      question: 'Where do I mix the salad?',
      choices: [
        ['icon-cooking-pot', 'By the hot pan'],
        ['chair', 'At the table'],
        ['spoon', 'Beside the stove'],
      ],
      answer: 1,
      because: 'The table is far from the heat and hot pans.',
      practice: 'With the stove off, ask a grown-up to show you a safe place to help.',
    },
    {
      id: 'laptop-care-band-6-8',
      band: 'band-6-8',
      title: 'Take care of a laptop',
      demoIcon: 'laptop',
      demo: 'Use clean hands, a flat desk, and close the lid gently. Liquids can spill inside and break a laptop.',
      question: 'Your friend offers you juice at the laptop. What helps?',
      choices: [
        ['table-snack', 'Put drinks far away'],
        ['chair', 'Balance on the desk edge'],
        ['keyboard', 'Put drinks on the keys'],
      ],
      answer: 0,
      because: 'Spills can damage the inside of a laptop.',
      practice: 'With a grown-up, check your laptop spot for drinks and cords before you play.',
    },
    {
      id: 'double-recipe-band-9-12',
      band: 'band-9-12',
      title: 'Double a recipe',
      demoIcon: 'bowl',
      demo: 'For one bowl I mix a cup of yogurt with half a cup of berries. For two bowls I double both amounts.',
      question: 'How many cups of berries go in two bowls?',
      choices: [
        ['digit-2', 'Two'],
        ['digit-1', 'One'],
        ['digit-4', 'Four'],
      ],
      answer: 1,
      because: 'Half a cup and half a cup make one cup.',
      practice: 'With a grown-up, choose a no-cook recipe safe for you. Double the amounts and measure together.',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-practical-life', topicStringSpecs(topic));

import { defineStrings } from '../../../../strings/defineStrings.ts';
import { topicStringSpecs } from '../../buildTopic.ts';
import { topicSchema, type RawTopicInput } from '../../schema.ts';

// IDs belong to saved progress. Keep them stable when editing a lesson or changing its order.
export const topic = topicSchema.parse({
  id: 'health',
  title: 'Health',
  icon: 'icon-stethoscope',
  lessons: [
    {
      id: 'wash-hands-band-3-5',
      band: 'band-3-5',
      title: 'Clean hands',
      demoIcon: 'water-drop',
      demo: 'Wet your hands and add soap. Scrub for twenty seconds. Then rinse and dry.',
      doIt: {
        kind: 'order',
        prompt: 'Put hand washing in order.',
        items: [
          {
            id: 'soap',
            icon: 'soap',
            label: 'Soap',
          },
          {
            id: 'scrub',
            icon: 'bubbles',
            label: 'Scrub',
          },
          {
            id: 'rinse',
            icon: 'water-drop',
            label: 'Rinse',
          },
          {
            id: 'dry',
            icon: 'towel-hand',
            label: 'Dry',
          },
        ],
      },
      because: 'Soap lather traps germs, so water can rinse them away.',
      practice: 'Wash hands with a grown-up before eating. Scrub between your fingers too.',
    },
    {
      id: 'food-groups-band-6-8',
      band: 'band-6-8',
      title: 'A colorful lunch',
      demoIcon: 'apple',
      demo: 'Rice is a grain. Carrots are vegetables. An apple adds fruit to my lunch.',
      doIt: {
        kind: 'place',
        prompt: 'Sort each food into its group.',
        items: [
          {
            id: 'banana',
            icon: 'banana',
            label: 'Banana',
            fits: ['fruit'],
          },
          {
            id: 'broccoli',
            icon: 'broccoli',
            label: 'Broccoli',
            fits: ['vegetable'],
          },
          {
            id: 'bread',
            icon: 'bread',
            label: 'Bread',
            fits: ['grain'],
          },
        ],
        targets: [
          {
            id: 'fruit',
            icon: 'apple',
            label: 'Fruit',
            capacity: 1,
          },
          {
            id: 'vegetable',
            icon: 'carrot',
            label: 'Vegetable',
            capacity: 1,
          },
          {
            id: 'grain',
            icon: 'rice',
            label: 'Grain',
            capacity: 1,
          },
        ],
      },
      because: 'A banana is a fruit. Broccoli is a vegetable, and bread is a grain.',
      practice: 'Draw your lunch. With a grown-up, name the groups your foods belong to.',
      paint: 'blank',
    },
    {
      id: 'sleep-routine-band-6-8',
      band: 'band-6-8',
      title: 'Ready for sleep',
      demoIcon: 'bed',
      steps: [
        {
          kind: 'say',
          icon: 'bed',
          text: 'Doing the same calm steps before bed signals your body to slow down.',
        },
        {
          kind: 'order',
          prompt: 'Put these calm bedtime steps in order.',
          items: [
            { id: 'brush', icon: 'toothbrush', label: 'Brush teeth' },
            { id: 'story', icon: 'book', label: 'Read a story' },
            { id: 'sleep', icon: 'bed', label: 'Lights out' },
          ],
          because: 'A steady order helps your body know sleep comes next.',
        },
        {
          kind: 'choose',
          prompt: 'Which activity fits right before bed?',
          choices: [
            { icon: 'book', label: 'A quiet story' },
            { icon: 'drum', label: 'A drum solo', whyWrong: 'Loud noise wakes your brain up instead of calming it.' },
            {
              icon: 'running',
              label: 'A running race',
              whyWrong: 'Fast running gets your heart racing right before sleep.',
            },
          ],
          answer: 0,
          because: 'A story is calm and helps your body settle down.',
        },
        {
          kind: 'try',
          icon: 'book',
          text: 'Choose a quiet activity to do before bed. Plan when to start it with a grown-up.',
        },
      ],
      because: 'A story is calm and helps your body settle down.',
    },
    {
      id: 'first-aid-band-9-12',
      band: 'band-9-12',
      title: 'First aid for a scrape',
      demoIcon: 'icon-stethoscope',
      demo: 'Tell a grown-up. Wash your hands. Clean a small scrape with water. Then put on a sterile bandage.',
      question: 'What do you do before the bandage?',
      choices: [
        ['water-drop', 'Rinse it'],
        ['hand', 'Rub it'],
        ['scarf', 'Cover it with a scarf'],
      ],
      answer: 0,
      because: 'Rinse dirt out with clean water before covering the scrape with a bandage.',
      practice: 'With a grown-up, find the first aid kit. Show where the wrapped bandages are.',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-health', topicStringSpecs(topic));

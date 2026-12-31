import { defineStrings } from '../../../../strings/defineStrings.ts';
import { topicStringSpecs } from '../../buildTopic.ts';
import { topicSchema, type RawTopicInput } from '../../schema.ts';

// IDs belong to saved progress. Keep them stable when editing a lesson or changing its order.
export const topic = topicSchema.parse({
  id: 'money',
  title: 'Money',
  icon: 'icon-wallet',
  lessons: [
    {
      id: 'count-dollars-band-3-5',
      band: 'band-3-5',
      title: 'Counting dollars',
      demoIcon: 'icon-wallet',
      demo: 'I put one pretend dollar down. Then another. One, two.',
      question: 'How many dollars?',
      choices: [
        ['digit-2', 'Two'],
        ['digit-1', 'One'],
        ['digit-3', 'Three'],
      ],
      answer: 0,
      because: 'One dollar and another dollar make two.',
      practice: 'Draw two pretend dollars. Count each one as you put it in a box.',
      paint: 'blank',
      activityId: 'count-the-flowers',
    },
    {
      id: 'saving-band-6-8',
      band: 'band-6-8',
      title: 'Save for later',
      demoIcon: 'kite',
      demo: 'A kite costs five dollars. I saved three. I need two more to buy it.',
      doIt: {
        kind: 'split',
        prompt: 'Show four dollars saved and how many you still need.',
        total: 6,
        itemIcon: 'dollar-bill',
        itemLabel: 'One dollar',
        targets: [
          {
            id: 'saved',
            icon: 'icon-wallet',
            label: 'Already saved',
            count: 4,
          },
          {
            id: 'needed',
            icon: 'kite',
            label: 'Still needed',
            count: 2,
          },
        ],
      },
      because: 'Four saved and two more make six.',
      practice: 'Draw a savings jar for something you want. Mark how much you have and what you still need.',
      paint: 'blank',
    },
    {
      id: 'ask-before-buy-band-6-8',
      band: 'band-6-8',
      title: 'Ask before you buy',
      demoIcon: 'phone',
      demo: 'Some screen buttons cost real money. A price tag means it is not free. Always ask first.',
      question: 'Which button needs a grown-up first?',
      choices: [
        ['button-price', '$4.99'],
        ['button-play', 'Play the game'],
        ['button-next', 'Go to next'],
      ],
      answer: 0,
      because: 'A price like four ninety-nine costs real money. Ask your grown-up first.',
      practice: 'With a grown-up, look at a game screen. Find any buttons with prices.',
    },
    {
      id: 'tradeoffs-band-9-12',
      band: 'band-9-12',
      title: 'A budget tradeoff',
      demoIcon: 'present',
      demo: 'My budget is ten dollars. I set aside four for a gift. A book costs six and a puzzle costs eight.',
      question: 'What fits without spending the gift money?',
      choices: [
        ['puzzle-piece', 'The puzzle'],
        ['book', 'The book'],
        ['present', 'Both of them'],
      ],
      answer: 1,
      because: 'Six dollars are free to spend, and the book costs six.',
      practice: 'Plan two ways to spend ten pretend dollars. Say what you give up with each choice.',
    },
    {
      id: 'ask-before-buy-band-9-12',
      band: 'band-9-12',
      title: 'Ask before you buy',
      demoIcon: 'phone',
      demo: 'Games can put paid buttons right next to free ones. Check for prices or store words before tapping.',
      question: 'Which button could charge a family account?',
      choices: [
        ['button-buy', '$2 pack'],
        ['button-play', 'Start game'],
        ['button-next', 'Next slide'],
      ],
      answer: 0,
      because: 'A dollar sign means real money. Check with a grown-up before you tap.',
      practice: 'Talk with a grown-up about the rules for paid add-ons on any device you use.',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-money', topicStringSpecs(topic));

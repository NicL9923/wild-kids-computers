import { defineStrings } from '../../../../strings/defineStrings.ts';
import { topicStringSpecs } from '../../buildTopic.ts';
import { topicSchema, type RawTopicInput } from '../../schema.ts';

// IDs belong to saved progress. Keep them stable when editing a lesson or changing its order.
export const topic = topicSchema.parse({
  id: 'time',
  title: 'Time',
  icon: 'alarm-clock',
  lessons: [
    {
      id: 'hour-band-3-5',
      band: 'band-3-5',
      title: "Three o'clock",
      demoIcon: 'clock-3-00',
      demo: "The long hand is at twelve. The short hand is at three. It is three o'clock.",
      question: 'Where is the short hand?',
      choices: [
        ['digit-3', 'Three'],
        ['digit-6', 'Six'],
        ['digit-9', 'Nine'],
      ],
      answer: 0,
      because: 'The short hand shows the hour. It is at three.',
      practice: 'Make a clock with a grown-up. Show three with a short paper hand.',
    },
    {
      id: 'half-past-band-6-8',
      band: 'band-6-8',
      title: 'Half past',
      demoIcon: 'clock-2-30',
      steps: [
        {
          kind: 'show',
          text: 'At half past two, the long hand reaches six. The short hand sits halfway between two and three.',
          visuals: [
            { icon: 'clock-2-30', label: 'Half past two' },
            { icon: 'clock-3-00', label: "Three o'clock" },
          ],
        },
        {
          kind: 'predict',
          prompt: 'Thirty minutes pass after three. Where is the long hand?',
          choices: [
            ['digit-6', 'Halfway around to six'],
            ['digit-3', 'A short hop to three'],
          ],
          revealIcon: 'clock-3-30',
          reveal: 'Thirty minutes is half an hour. The long minute hand moves halfway around to six.',
        },
        {
          kind: 'choose',
          prompt: 'Where does the long hand land at half past four?',
          choices: [
            { icon: 'digit-6', label: 'Six' },
            {
              icon: 'digit-4',
              label: 'Four',
              whyWrong: 'The short hour hand passes four, while the long minute hand sits on six.',
            },
            {
              icon: 'digit-9',
              label: 'Nine',
              whyWrong: 'Nine is three quarters of the way around, not halfway.',
            },
          ],
          answer: 0,
          because: 'At half past, the long hand has gone halfway around the clock, to six.',
        },
        {
          kind: 'try',
          icon: 'clock-2-30',
          text: 'Move paper hands or the time lab clock to show half past four. Check both hands.',
        },
      ],
      because: 'At half past, the long hand has gone halfway, to six.',
      activityId: 'tell-the-time',
    },
    {
      id: 'then-and-now-band-6-8',
      band: 'band-6-8',
      title: 'Sending messages then and now',
      demoIcon: 'envelope',
      steps: [
        {
          kind: 'say',
          icon: 'envelope',
          text: 'Long ago, people sent news by paper letter. Later came telephones, and then laptops that send messages in seconds.',
        },
        {
          kind: 'order',
          prompt: 'Put these message tools from oldest to newest.',
          items: [
            { id: 'letter', icon: 'envelope', label: 'Paper letter' },
            { id: 'telephone', icon: 'telephone', label: 'Corded telephone' },
            { id: 'laptop', icon: 'laptop', label: 'Laptop' },
          ],
          because: 'Paper letters came first, then telephones, and later portable laptops.',
        },
        {
          kind: 'choose',
          prompt: 'How did sending messages change from letters to laptops?',
          choices: [
            { icon: 'laptop', label: 'Messages travel much faster' },
            {
              icon: 'envelope',
              label: 'People stopped writing words',
              whyWrong: 'People still write words on laptops and in letters; delivery got much faster.',
            },
            {
              icon: 'telephone',
              label: 'Letters disappeared forever',
              whyWrong: 'People still mail cards and letters today alongside faster tools.',
            },
          ],
          answer: 0,
          because: 'New tools let people share messages across long distances in seconds instead of days.',
        },
        {
          kind: 'try',
          icon: 'telephone',
          text: 'Ask an older family member how they contacted friends when they were your age.',
        },
      ],
      because: 'Communication moved from paper letters to telephones and laptops over time.',
      activityId: 'parts-of-a-computer',
    },
    {
      id: 'quarter-hours-band-9-12',
      band: 'band-9-12',
      title: 'Quarter hours',
      demoIcon: 'clock-4-15',
      steps: [
        {
          kind: 'show',
          text: 'An hour has sixty minutes, so a quarter is fifteen. Three is quarter past, nine is quarter to.',
          visuals: [
            { icon: 'clock-4-15', label: 'Quarter past four' },
            { icon: 'clock-3-30', label: 'Half past three' },
          ],
        },
        {
          kind: 'choose',
          prompt: 'Where is the minute hand at quarter to five?',
          choices: [
            { icon: 'digit-9', label: 'Nine' },
            {
              icon: 'digit-3',
              label: 'Three',
              whyWrong: 'Three is fifteen minutes after the hour, which is quarter past.',
            },
            {
              icon: 'digit-5',
              label: 'Five',
              whyWrong: 'Five means twenty-five minutes past, while the hour hand nears five.',
            },
          ],
          answer: 0,
          because: 'Quarter to means fifteen minutes before the next hour, with the minute hand on nine.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'clock-4-15',
          text: 'Sixty minutes split into four quarters of fifteen. That lets you read clocks fast without counting every mark.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'The bus leaves at quarter past four. You arrive at four. How long do you wait?',
          choices: [
            { icon: 'clock-4-15', label: 'Fifteen minutes' },
            {
              icon: 'clock-3-30',
              label: 'Thirty minutes',
              whyWrong: 'Thirty minutes is half an hour. One quarter hour is fifteen minutes.',
            },
            {
              icon: 'digit-4',
              label: 'Four minutes',
              whyWrong: 'Quarter past means fifteen minutes past, not four minutes.',
            },
          ],
          answer: 0,
          because: 'Quarter past four is four fifteen, which is fifteen minutes after four.',
        },
        {
          kind: 'try',
          icon: 'clock-4-15',
          text: 'Draw quarter past four and quarter to five. Place the hour hand closer to five on the second clock.',
        },
      ],
      because: 'Quarter to means fifteen minutes before, with the minute hand on nine.',
      paint: 'blank',
      activityId: 'tell-the-time',
    },
    {
      id: 'computing-history-band-9-12',
      band: 'band-9-12',
      title: 'Counting tools then and now',
      demoIcon: 'abacus',
      steps: [
        {
          kind: 'show',
          text: 'Long before electronic computers, people used counting beads and paper ledgers to track numbers and records.',
          visuals: [
            { icon: 'abacus', label: 'Abacus' },
            { icon: 'computer', label: 'Desktop computer' },
            { icon: 'laptop', label: 'Laptop' },
          ],
        },
        {
          kind: 'order',
          prompt: 'Order these calculating tools from earliest to newest.',
          items: [
            { id: 'abacus', icon: 'abacus', label: 'Abacus beads' },
            { id: 'ledger', icon: 'notebook', label: 'Paper ledger' },
            { id: 'desktop', icon: 'computer', label: 'Desktop computer' },
            { id: 'laptop', icon: 'laptop', label: 'Portable laptop' },
          ],
          because: 'Counting frames and paper records came centuries before desktop and portable computers.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'computer',
          text: 'Parts shrank from room-sized cabinets to tiny chips. Computers moved from labs into desks, backpacks, and pockets.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'A museum shows a wooden bead frame. What problem did it solve?',
          choices: [
            { icon: 'abacus', label: 'Fast, accurate counting' },
            {
              icon: 'envelope',
              label: 'Sending instant digital mail',
              whyWrong: 'An abacus calculated totals by hand; electronic networks came centuries later.',
            },
            {
              icon: 'camera',
              label: 'Taking color photographs',
              whyWrong: 'Bead frames tracked numbers and prices, not photographs.',
            },
          ],
          answer: 0,
          because: 'An abacus helped people add, subtract, and check trade totals reliably.',
        },
        {
          kind: 'try',
          icon: 'abacus',
          text: 'Compare looking up a fact fifty years ago versus today. Name one strength of each method.',
        },
      ],
      because: 'Tools for counting and keeping records grew smaller and faster from the abacus to modern computers.',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-time', topicStringSpecs(topic));

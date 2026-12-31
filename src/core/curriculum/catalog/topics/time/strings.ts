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
      demo: 'At half past two, the long hand is on six. The short hand is halfway from two to three.',
      question: 'Where does the long hand land at half past four?',
      choices: [
        ['digit-6', 'Six'],
        ['digit-4', 'Four'],
        ['digit-9', 'Nine'],
      ],
      answer: 0,
      because: 'At half past, the long hand has gone halfway, to six.',
      practice: 'Move paper hands to show half past four. Check where both hands sit.',
      activityId: 'tell-the-time',
    },
    {
      id: 'quarter-hours-band-9-12',
      band: 'band-9-12',
      title: 'Quarter hours',
      demoIcon: 'clock-4-15',
      demo: 'A quarter hour is fifteen minutes. The minute hand reaches three at quarter past and nine at quarter to.',
      question: 'Where is the minute hand at quarter to five?',
      choices: [
        ['digit-9', 'Nine'],
        ['digit-3', 'Three'],
        ['digit-5', 'Five'],
      ],
      answer: 0,
      because: 'Quarter to means fifteen minutes before, with the minute hand on nine.',
      practice: 'Draw quarter past four and quarter to five. Move the hour hand closer to five on the second clock.',
      paint: 'blank',
      activityId: 'tell-the-time',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-time', topicStringSpecs(topic));

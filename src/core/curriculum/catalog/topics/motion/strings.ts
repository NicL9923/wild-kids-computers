import { defineStrings } from '../../../../strings/defineStrings.ts';
import { topicStringSpecs } from '../../buildTopic.ts';
import { topicSchema, type RawTopicInput } from '../../schema.ts';

// IDs belong to saved progress. Keep them stable when editing a lesson or changing its order.
export const topic = topicSchema.parse({
  id: 'motion',
  title: 'Copy a move',
  icon: 'waving-hand',
  lessons: [
    {
      id: 'open-hand-band-3-5',
      band: 'band-3-5',
      title: 'A waving hand',
      demoIcon: 'person',
      demo: 'I spread my fingers wide and move my hand side to side.',
      question: 'Which hand is waving?',
      choices: [
        ['icon-fist', 'A fist'],
        ['waving-hand', 'An open hand'],
        ['pointing-finger', 'A pointing finger'],
      ],
      answer: 1,
      because: 'The open hand moves side to side to wave.',
      practice: 'Wave to a grown-up. Take turns copying each other.',
    },
    {
      id: 'mirror-band-6-8',
      band: 'band-6-8',
      title: 'Mirror moves',
      demoIcon: 'person',
      demo: 'Two friends face each other like a mirror. Copy the same body part directly across from your partner.',
      question: 'Your partner lifts a hand. What do you lift?',
      choices: [
        ['hand', 'A hand'],
        ['foot', 'A foot'],
        ['nose', 'Your nose'],
      ],
      answer: 0,
      because: 'A mirror shows the same body part moving.',
      practice: 'Sit facing a partner. Make a slow motion that feels comfortable. Switch who leads.',
    },
    {
      id: 'reverse-motion-band-9-12',
      band: 'band-9-12',
      title: 'Reverse a sequence',
      demoIcon: 'person',
      demo: 'I touch my shoulder, wave, then clap. To play the moves backward, I start with the last move.',
      question: 'Which move starts the reversed sequence?',
      choices: [
        ['clapping-hands', 'Clap'],
        ['waving-hand', 'Wave'],
        ['arm', 'Touch my shoulder'],
      ],
      answer: 0,
      because: 'Backward starts with the last move, which was clap.',
      practice: 'Make three comfortable motions. Ask a partner to copy them forward and then backward.',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-motion', topicStringSpecs(topic));

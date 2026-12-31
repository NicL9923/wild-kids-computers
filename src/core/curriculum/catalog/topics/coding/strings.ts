import { defineStrings } from '../../../../strings/defineStrings.ts';
import { topicStringSpecs } from '../../buildTopic.ts';
import { topicSchema, type RawTopicInput } from '../../schema.ts';

// IDs belong to saved progress. Keep them stable when editing a lesson or changing its order.
export const topic = topicSchema.parse({
  id: 'coding',
  title: 'Coding',
  icon: 'icon-bot',
  lessons: [
    {
      id: 'robot-steps-band-3-5',
      band: 'band-3-5',
      title: 'Robot steps',
      demoIcon: 'icon-bot',
      demo: 'My robot follows two steps. First wave. Then clap.',
      question: 'What comes first?',
      choices: [
        ['clapping-hands', 'Clap'],
        ['waving-hand', 'Wave'],
        ['walking', 'Walk'],
      ],
      answer: 1,
      because: 'The robot waves first. Then it claps.',
      practice: 'Give a grown-up two moves. Watch your robot follow them in order.',
      activityId: 'robot-first-steps',
    },
    {
      id: 'exact-steps-band-3-5',
      band: 'band-3-5',
      title: 'Exactly as I say',
      demoIcon: 'bee-down-flower-right',
      demo: 'Computers follow every word. Say down to the bee, and it goes down. It cannot guess.',
      question: 'You say up. Where does the bee go?',
      choices: [
        ['arrow-up', 'Up'],
        ['flower', 'To the flower'],
        ['arrow-right', 'Right'],
      ],
      answer: 0,
      because: 'It goes up because you said up. It follows your exact words.',
      practice: 'With a grown-up, play robot. Follow only the exact step they say.',
      activityId: 'robot-first-steps',
    },
    {
      id: 'repeat-band-6-8',
      band: 'band-6-8',
      title: 'A loop',
      demoIcon: 'icon-bot',
      demo: 'A loop repeats a set of steps. Loop a clap and a wave twice. Clap, wave, clap, wave.',
      question: 'How many waves did the robot make?',
      choices: [
        ['digit-4', 'Four'],
        ['digit-2', 'Two'],
        ['digit-1', 'One'],
      ],
      answer: 1,
      because: 'Each loop has one wave, and the loop runs twice.',
      practice: 'Make up two moves. Ask a partner to loop the pair three times.',
      activityId: 'robot-patterns',
    },
    {
      id: 'debug-turn-band-9-12',
      band: 'band-9-12',
      title: 'Find the bug',
      demoIcon: 'icon-bot',
      demo: 'A robot faces north. It turns right and goes east. Our plan says it should go west.',
      question: 'Which turn would fix the program?',
      choices: [
        ['turn-right', 'Turn right'],
        ['turn-left', 'Turn left'],
        ['arrow-up', 'Go straight'],
      ],
      answer: 1,
      because: 'A robot facing north turns left to face west.',
      practice: 'Draw a route on squares. Write a move for each step. Test the moves with a paper robot.',
      paint: 'grid',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-coding', topicStringSpecs(topic));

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
      steps: [
        {
          kind: 'say',
          icon: 'icon-bot',
          text: 'A loop repeats a group of steps without rewriting them. Loop clap then wave twice: clap, wave, clap, wave.',
        },
        {
          kind: 'predict',
          prompt: 'Clap and wave, three times over. How many claps?',
          choices: [
            ['digit-3', 'Three claps'],
            ['digit-1', 'One clap'],
          ],
          revealIcon: 'digit-3',
          reveal: 'Three claps happen because the entire pair runs once for each trip through the loop.',
        },
        {
          kind: 'choose',
          prompt: 'Clap, then wave, two times over. How many waves?',
          choices: [
            { icon: 'digit-2', label: 'Two' },
            {
              icon: 'digit-4',
              label: 'Four',
              whyWrong: 'Four is the total moves, while only two of those moves are waves.',
            },
            {
              icon: 'digit-1',
              label: 'One',
              whyWrong: 'The loop runs twice, so each move inside runs twice.',
            },
          ],
          answer: 0,
          because: 'Each loop has one wave, and the loop runs twice.',
        },
        {
          kind: 'try',
          icon: 'icon-bot',
          text: 'Make up two moves. Ask a partner to loop the pair three times in order.',
        },
      ],
      because: 'Each loop has one wave, and the loop runs twice.',
      activityId: 'robot-patterns',
    },
    {
      id: 'debug-turn-band-9-12',
      band: 'band-9-12',
      title: 'Find the bug',
      demoIcon: 'icon-bot',
      steps: [
        {
          kind: 'say',
          icon: 'icon-bot',
          text: 'Debugging means tracing code one step at a time. Find where the actual path splits from the goal.',
        },
        {
          kind: 'choose',
          prompt: 'The robot faces north, then turns right to face east. We want it to face west. What is the fix?',
          choices: [
            { icon: 'turn-left', label: 'Turn left' },
            {
              icon: 'turn-right',
              label: 'Turn right',
              whyWrong: 'Turning right from north faces east, which is the opposite direction.',
            },
            {
              icon: 'arrow-up',
              label: 'Go straight',
              whyWrong: 'Going straight from north keeps heading north instead of turning west.',
            },
          ],
          answer: 0,
          because: 'A robot facing north turns left to face west.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'magnifying-glass',
          text: 'Stepping through code line by line isolates the exact block causing a detour. No need to rewrite everything.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'The robot draws three sides instead of a square. What is the simplest fix?',
          choices: [
            { icon: 'icon-bot', label: 'Change loop count 3 to 4' },
            {
              icon: 'digit-2',
              label: 'Change loop count 3 to 2',
              whyWrong: 'A square needs four sides, so lowering the count to two makes fewer sides.',
            },
            {
              icon: 'turn-right',
              label: 'Remove the turn block',
              whyWrong: 'Without turns, the robot only draws one straight line.',
            },
          ],
          answer: 0,
          because: 'Updating the loop count from three to four adds the fourth side cleanly.',
        },
        {
          kind: 'try',
          icon: 'icon-bot',
          text: 'Draw a short route on grid squares. Write moves for each step and test them with a paper robot.',
        },
      ],
      because: 'A robot facing north turns left to face west.',
      paint: 'grid',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-coding', topicStringSpecs(topic));

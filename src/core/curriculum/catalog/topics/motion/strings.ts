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
      steps: [
        {
          kind: 'say',
          icon: 'mirror',
          text: 'Two partners face each other like a mirror. Match each slow move directly across.',
        },
        {
          kind: 'match',
          prompt: 'Match each leader move to its mirror reflection.',
          pairs: [
            {
              id: 'hand-hand',
              leftIcon: 'hand',
              leftLabel: 'Lift hand',
              rightIcon: 'waving-hand',
              rightLabel: 'Lift facing hand',
              whyWrong: 'A mirror matches the same body part directly across from your partner.',
            },
            {
              id: 'foot-foot',
              leftIcon: 'foot',
              leftLabel: 'Tap foot',
              rightIcon: 'footprints',
              rightLabel: 'Tap facing foot',
              whyWrong: 'Match the foot directly opposite the one your partner taps.',
            },
          ],
          because: 'A mirror copies the matching body part directly across at the same speed.',
        },
        {
          kind: 'choose',
          prompt: 'Your partner lifts a hand slowly. What do you lift?',
          choices: [
            { icon: 'hand', label: 'The hand across' },
            {
              icon: 'foot',
              label: 'A foot',
              whyWrong: 'A mirror reflects the same body part, so lift a hand to match.',
            },
            {
              icon: 'nose',
              label: 'Wiggle your nose',
              whyWrong: 'Watch your partner closely and match the hand they lifted.',
            },
          ],
          answer: 0,
          because: 'A mirror shows the same body part moving directly across.',
        },
        {
          kind: 'try',
          icon: 'mirror',
          text: 'Sit facing a partner. Make one slow, comfortable motion, then switch who leads.',
        },
      ],
      because: 'A mirror shows the same body part moving.',
    },
    {
      id: 'reverse-motion-band-9-12',
      band: 'band-9-12',
      title: 'Reverse a sequence',
      demoIcon: 'person',
      steps: [
        {
          kind: 'say',
          icon: 'person',
          text: 'A movement sequence plays forward from first to last. Reversing it starts with the final move and steps backward.',
        },
        {
          kind: 'order',
          prompt: 'Reverse: shoulder, wave, clap. Put the backward order.',
          items: [
            { id: 'clap', icon: 'clapping-hands', label: 'Clap' },
            { id: 'wave', icon: 'waving-hand', label: 'Wave' },
            { id: 'shoulder', icon: 'arm', label: 'Touch shoulder' },
          ],
          because: 'Reversing puts the last move first and the first move last.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'clipboard',
          text: 'Reversing steps trains working memory. It helps in coding, dance, and retracing routes to undo actions.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'Going forward, you step left, jump, then turn. Going backward, which move comes last?',
          choices: [
            { icon: 'arrow-left-right', label: 'Step left' },
            {
              icon: 'turn-right',
              label: 'Turn',
              whyWrong: 'Turn was last forward, so it comes first when reversed, not last.',
            },
            {
              icon: 'running',
              label: 'Jump',
              whyWrong: 'Jump sits in the middle both forward and backward.',
            },
          ],
          answer: 0,
          because: 'The first move of the forward sequence becomes the final move in reverse.',
        },
        {
          kind: 'try',
          icon: 'person',
          text: 'Create three comfortable motions. Ask a partner to copy them forward and then in reverse.',
        },
      ],
      because: 'Backward starts with the last move, which was clap.',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-motion', topicStringSpecs(topic));

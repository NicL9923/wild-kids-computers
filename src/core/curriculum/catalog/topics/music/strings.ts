import { defineStrings } from '../../../../strings/defineStrings.ts';
import { topicStringSpecs } from '../../buildTopic.ts';
import { topicSchema, type RawTopicInput } from '../../schema.ts';

// IDs belong to saved progress. Keep them stable when editing a lesson or changing its order.
export const topic = topicSchema.parse({
  id: 'music',
  title: 'Music',
  icon: 'music-note',
  lessons: [
    {
      id: 'beat-band-3-5',
      band: 'band-3-5',
      title: 'Find the beat',
      demoIcon: 'music-note',
      demo: 'I play a steady beat with two sticks. Tap, tap, tap.',
      question: 'Which one uses drumsticks?',
      choices: [
        ['trumpet', 'A trumpet'],
        ['drum', 'A drum'],
        ['piano', 'A piano'],
      ],
      answer: 1,
      because: 'You use drumsticks on a drum for each beat.',
      practice: 'Tap your knees with a grown-up. Try to tap together.',
    },
    {
      id: 'rhythm-band-6-8',
      band: 'band-6-8',
      title: 'Rhythm and rests',
      demoIcon: 'music-note',
      demo: 'Rhythm is a pattern of sounds and spaces. Clap, clap, rest. Stay quiet on the rest.',
      question: 'What comes after the second clap?',
      choices: [
        ['muted-speaker', 'A rest'],
        ['clapping-hands', 'Clap'],
        ['drum', 'A drum'],
      ],
      answer: 0,
      because: 'The pattern is clap, clap, rest. The rest comes third.',
      practice: 'Clap a rhythm with a quiet space. Have someone echo it.',
    },
    {
      id: 'melody-band-9-12',
      band: 'band-9-12',
      title: 'Trace a melody',
      demoIcon: 'trend-up',
      demo: 'A melody is a line of notes. Low, middle, high makes a rising tune.',
      question: 'Which line follows high, middle, low?',
      choices: [
        ['trend-down', 'Falling'],
        ['trend-up', 'Rising'],
        ['arrow-left-right', 'Staying level'],
      ],
      answer: 0,
      because: 'Each note is lower than the last, so the line falls.',
      practice: 'Hum a short tune. Trace the rise and fall of the notes with a finger.',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-music', topicStringSpecs(topic));

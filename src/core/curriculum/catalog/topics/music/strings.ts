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
      id: 'sound-contrasts-band-3-5',
      band: 'band-3-5',
      title: 'High, low, loud, soft',
      demoIcon: 'ear',
      demo: 'Sounds can be high or low, loud or soft, fast or slow.',
      question: 'Which sound is usually soft and quiet?',
      choices: [
        ['leaf', 'A falling leaf'],
        ['drum', 'A big drum'],
        ['fire-truck', 'A fire truck'],
      ],
      answer: 0,
      because: 'A falling leaf makes a soft sound when it lands.',
      practice: 'Play the music lab to compare high, low, loud, and soft sounds.',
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
      id: 'instrument-sounds-band-6-8',
      band: 'band-6-8',
      title: 'Instrument voices',
      demoIcon: 'headphones',
      demo: 'Each instrument makes its own voice. Blow air, pluck strings, or tap a skin.',
      question: 'Which instrument makes sound when you blow air?',
      choices: [
        ['flute', 'A flute'],
        ['drum', 'A drum'],
        ['guitar', 'A guitar'],
      ],
      answer: 0,
      because: 'A flute sounds when air moves across its opening.',
      practice: 'Listen in the music lab and name each instrument by its sound.',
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

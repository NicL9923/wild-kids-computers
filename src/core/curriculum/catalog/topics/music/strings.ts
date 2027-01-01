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
      demo: 'A steady beat stays even, like walking steps or a ticking clock.',
      question: 'Which one makes a steady beat?',
      choices: [
        ['drum', 'Tap, tap, tap'],
        ['door', 'One single knock'],
        ['muted-speaker', 'No sound at all'],
      ],
      answer: 0,
      because: 'Tap, tap, tap keeps an even, steady beat.',
      practice: 'Tap your knees in a steady beat with a grown-up. Try the music lab next.',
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
      steps: [
        {
          kind: 'say',
          icon: 'music-note',
          text: 'Rhythm mixes sounds and silent spaces called rests. Clap, clap, rest keeps silence on beat three.',
        },
        {
          kind: 'order',
          prompt: 'Put clap, clap, rest in order.',
          items: [
            { id: 'clap-one', icon: 'clapping-hands', label: 'First clap' },
            { id: 'clap-two', icon: 'drum', label: 'Second beat' },
            { id: 'rest-three', icon: 'muted-speaker', label: 'Quiet rest' },
          ],
          because: 'The pattern plays two beats of sound and then one beat of silence.',
        },
        {
          kind: 'choose',
          prompt: 'In clap, clap, rest, what happens on beat three?',
          choices: [
            { icon: 'muted-speaker', label: 'Stay quiet for a rest' },
            {
              icon: 'clapping-hands',
              label: 'Clap extra loud',
              whyWrong: 'A rest is a silent beat, not a louder sound.',
            },
            {
              icon: 'trumpet',
              label: 'Speed up the song',
              whyWrong: 'A rest keeps the same steady tempo, just without sound.',
            },
          ],
          answer: 0,
          because: 'A rest counts a beat of silence so the rhythm pattern stays clear.',
        },
        {
          kind: 'try',
          icon: 'clapping-hands',
          text: 'Clap a short pattern with one rest. Try building it in the music lab.',
        },
      ],
      because: 'The pattern is clap, clap, rest. The rest comes third.',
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
    {
      id: 'melody-shapes-band-9-12',
      band: 'band-9-12',
      title: 'Phrases and variation',
      demoIcon: 'piano',
      steps: [
        {
          kind: 'show',
          text: 'Composers repeat a musical phrase and change one detail, like rhythm or ending pitch, to create a variation.',
          visuals: [
            { icon: 'trend-up', label: 'Rising phrase' },
            { icon: 'trend-down', label: 'Falling answer' },
            { icon: 'piano', label: 'Variation' },
          ],
        },
        {
          kind: 'choose',
          prompt: 'A tune goes low, high, low like a hill. Which shape fits?',
          choices: [
            { icon: 'mountain', label: 'Rises then falls' },
            {
              icon: 'trend-up',
              label: 'Only climbs upward',
              whyWrong: 'The last note returns low, so it climbs and then falls.',
            },
            {
              icon: 'arrow-left-right',
              label: 'Stays on one note',
              whyWrong: 'The pitch rises to high and returns low instead of staying flat.',
            },
          ],
          answer: 0,
          because: 'Moving low to high to low makes an arch shape that rises then falls.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'music-note',
          text: 'Repeating a phrase gives listeners something familiar. Changing one note or rest keeps the melody fresh.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'You wrote a four-note phrase and want a gentle variation. What fits?',
          choices: [
            { icon: 'piano', label: 'Keep rhythm, change last note' },
            {
              icon: 'muted-speaker',
              label: 'Erase every single note',
              whyWrong: 'A variation keeps part of the original idea recognizable.',
            },
            {
              icon: 'alarm-clock',
              label: 'Play an unrelated siren',
              whyWrong: 'A variation builds on your first phrase rather than discarding it.',
            },
          ],
          answer: 0,
          because: 'Keeping the rhythm while shifting the ending note links both phrases clearly.',
        },
        {
          kind: 'try',
          icon: 'piano',
          text: 'Open the music lab and make a four-beat melody. Play it, then change one note for a variation.',
        },
      ],
      because: 'Variation keeps part of a musical phrase familiar while changing one element.',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-music', topicStringSpecs(topic));

import { defineStrings } from '../../../../strings/defineStrings.ts';
import { topicStringSpecs } from '../../buildTopic.ts';
import { topicSchema, type RawTopicInput } from '../../schema.ts';

// IDs belong to saved progress. Keep them stable when editing a lesson or changing its order.
export const topic = topicSchema.parse({
  id: 'space',
  title: 'Space',
  icon: 'planet',
  lessons: [
    {
      id: 'day-and-night-band-3-5',
      band: 'band-3-5',
      title: 'Day and night',
      demoIcon: 'earth',
      steps: [
        {
          kind: 'show',
          text: 'The Sun brings bright day. Night is dark.',
          visuals: [
            { icon: 'sun', label: 'Day' },
            { icon: 'moon', label: 'Night' },
          ],
        },
        {
          kind: 'place',
          prompt: 'Put each picture in day or night.',
          targets: [
            { id: 'day', icon: 'sun', label: 'Day', capacity: 2 },
            { id: 'night', icon: 'moon', label: 'Night', capacity: 2 },
          ],
          items: [
            {
              id: 'sunglasses',
              icon: 'sunglasses',
              label: 'Sunglasses',
              fits: ['day'],
              whyWrong: 'We wear sunglasses in bright sun.',
            },
            { id: 'kite', icon: 'kite', label: 'Kite', fits: ['day'], whyWrong: 'We fly kites outside in daytime.' },
            { id: 'owl', icon: 'owl', label: 'Owl', fits: ['night'], whyWrong: 'Owls stay awake in the dark.' },
            { id: 'bed', icon: 'bed', label: 'Bed', fits: ['night'], whyWrong: 'We sleep in bed at night.' },
          ],
          because: 'The Sun lights up daytime, and night is dark and quiet.',
        },
        {
          kind: 'try',
          icon: 'sun',
          text: 'With a grown-up, shine a flashlight on a turning ball.',
        },
      ],
      because: 'The Sun lights the side of Earth facing it.',
    },
    {
      id: 'earth-and-moon-band-3-5',
      band: 'band-3-5',
      title: 'Our Moon',
      demoIcon: 'earth',
      demo: 'Earth goes around the Sun. Something smaller goes around Earth every month.',
      question: 'What travels around Earth?',
      choices: [
        ['sun', 'The Sun'],
        ['full-moon', 'The Moon'],
        ['planet', 'Saturn'],
      ],
      answer: 1,
      because: 'The Moon circles Earth about once a month.',
      practice: 'With a grown-up, look at the Moon. Draw its shape.',
      paint: 'blank',
    },
    {
      id: 'solar-system-band-6-8',
      band: 'band-6-8',
      title: 'Our solar system',
      demoIcon: 'icon-telescope',
      demo: 'A star sits in the middle of our solar system. Planets like Earth circle that star.',
      question: 'Which one is a star?',
      choices: [
        ['sun', 'The Sun'],
        ['earth', 'Earth'],
        ['full-moon', 'The Moon'],
      ],
      answer: 0,
      because: 'The Sun is a star. Earth is a planet and the Moon circles Earth.',
      practice: 'Draw the Sun and all eight planets in order. Mark Earth.',
      paint: 'blank',
      allow: {
        demo: ['star'],
        question: ['star'],
        because: ['star'],
      },
    },
    {
      id: 'gravity-and-orbits-band-6-8',
      band: 'band-6-8',
      title: 'Gravity and orbits',
      demoIcon: 'planet',
      demo: 'Things pull on each other across space. That pull keeps planets circling instead of flying away.',
      question: 'What invisible pull keeps planets orbiting the Sun?',
      choices: [
        ['wind', 'Blowing wind'],
        ['arrow-down', 'Gravity'],
        ['magnet', 'Magnets'],
      ],
      answer: 1,
      because: "The Sun's gravity bends each planet's path into an orbit.",
      practice: 'With a grown-up, hold a small ball and a bigger ball up high. Drop both together. Which lands first?',
    },
    {
      id: 'stars-and-galaxies-band-9-12',
      band: 'band-9-12',
      title: 'Stars and galaxies',
      demoIcon: 'icon-telescope',
      demo: 'Stars are giant balls of hot gas. Billions gather in galaxies. We live in the Milky Way.',
      question: 'What is a giant system of billions of stars called?',
      choices: [
        ['planet', 'A planet'],
        ['sparkles', 'A galaxy'],
        ['sun', 'A solar system'],
      ],
      answer: 1,
      because: 'A galaxy holds billions of suns. Our solar system has just one.',
      practice: 'Sketch a spiral galaxy. Mark our solar system about halfway out from the center.',
      paint: 'blank',
      allow: {
        title: ['star'],
        demo: ['star'],
        question: ['star'],
      },
    },
    {
      id: 'exploring-space-band-9-12',
      band: 'band-9-12',
      title: 'Exploring space',
      demoIcon: 'planet',
      demo: 'Telescopes gather light from distant worlds. Robot rovers drive on Mars and send data home.',
      question: 'Which tool lands on Mars to test rocks up close?',
      choices: [
        ['icon-bot', 'A robotic rover'],
        ['icon-telescope', 'A telescope on Earth'],
        ['balloon', 'A weather balloon'],
      ],
      answer: 0,
      because: 'A rover can touch and drill rocks. A telescope only looks from far away.',
      practice: 'Design a rover for an icy moon. Draw its power source and tools.',
      paint: 'blank',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-space', topicStringSpecs(topic));

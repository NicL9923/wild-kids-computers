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
      practice: 'With a grown-up, look at the Moon tonight. Is it round, or is a piece in shadow?',
      paint: 'blank',
    },
    {
      id: 'solar-system-band-6-8',
      band: 'band-6-8',
      title: 'Our solar system',
      demoIcon: 'icon-telescope',
      steps: [
        {
          kind: 'show',
          text: 'The Sun is a star at the center. Planets circle the Sun, and moons circle planets.',
          visuals: [
            { icon: 'sun', label: 'The Sun' },
            { icon: 'earth', label: 'Earth' },
            { icon: 'full-moon', label: 'The Moon' },
          ],
        },
        {
          kind: 'match',
          prompt: 'Match each object to what it is.',
          pairs: [
            {
              id: 'sun-star',
              leftIcon: 'sun',
              leftLabel: 'The Sun',
              rightIcon: 'star',
              rightLabel: 'A star',
              whyWrong: 'The Sun shines with its own light because it is a star.',
            },
            {
              id: 'earth-planet',
              leftIcon: 'earth',
              leftLabel: 'Earth',
              rightIcon: 'planet',
              rightLabel: 'A planet',
              whyWrong: 'Earth is a planet that orbits the Sun.',
            },
            {
              id: 'moon-orbit',
              leftIcon: 'full-moon',
              leftLabel: 'The Moon',
              rightIcon: 'moon',
              rightLabel: 'Orbits Earth',
              whyWrong: 'The Moon travels around Earth, not around the Sun alone.',
            },
          ],
          because: 'The Sun is a star, Earth is a planet, and the Moon orbits Earth.',
        },
        {
          kind: 'choose',
          prompt: 'Which one makes its own bright light?',
          choices: [
            { icon: 'sun', label: 'The Sun' },
            {
              icon: 'earth',
              label: 'Earth',
              whyWrong: 'Earth is a planet. Sunlight lights up Earth.',
            },
            {
              icon: 'full-moon',
              label: 'The Moon',
              whyWrong: 'The Moon reflects sunlight instead of making its own light.',
            },
          ],
          answer: 0,
          because: 'Stars like the Sun shine with their own light. Planets and moons reflect it.',
        },
        {
          kind: 'try',
          icon: 'sun',
          text: 'Draw the Sun and all eight planets in order. Never look directly at the real Sun.',
        },
      ],
      because: 'The Sun is a star. Earth is a planet and the Moon circles Earth.',
      paint: 'blank',
      allow: {
        because: ['star'],
        steps: {
          s0_text: ['star'],
          's1_right_sun-star': ['star'],
          's1_why_sun-star': ['star'],
          s1_because: ['star'],
          s2_because: ['star'],
        },
      },
    },
    {
      id: 'gravity-and-orbits-band-6-8',
      band: 'band-6-8',
      title: 'Gravity and orbits',
      demoIcon: 'planet',
      steps: [
        {
          kind: 'say',
          icon: 'planet',
          text: 'Gravity pulls objects toward each other across space. That pull bends a moving planet into an orbit.',
        },
        {
          kind: 'predict',
          prompt: 'If the Sun stopped pulling, where would Earth go?',
          choices: [
            ['arrow-right', 'Fly off straight'],
            ['planet', 'Keep circling'],
          ],
          revealIcon: 'arrow-right',
          reveal:
            'Earth would fly straight off into space. Gravity is the steady inward pull that keeps orbits curved.',
        },
        {
          kind: 'choose',
          prompt: 'What invisible pull keeps planets orbiting the Sun?',
          choices: [
            { icon: 'arrow-down', label: 'Gravity' },
            {
              icon: 'wind',
              label: 'Blowing wind',
              whyWrong: 'Space has no air for wind. Gravity pulls across empty space.',
            },
            {
              icon: 'magnet',
              label: 'Magnets',
              whyWrong: 'Gravity pulls all mass together, not just magnetic metals.',
            },
          ],
          answer: 0,
          because: "The Sun's gravity bends each planet's path into an orbit.",
        },
        {
          kind: 'try',
          icon: 'planet',
          text: 'Hold one end of a short yarn loop with a grown-up. Walk around it to feel an inward pull.',
        },
      ],
      because: "The Sun's gravity bends each planet's path into an orbit.",
    },
    {
      id: 'stars-and-galaxies-band-9-12',
      band: 'band-9-12',
      title: 'Stars and galaxies',
      demoIcon: 'icon-telescope',
      steps: [
        {
          kind: 'show',
          text: 'A solar system has a star and its planets. A big galaxy holds billions of stars held together by gravity.',
          visuals: [
            { icon: 'sun', label: 'One star' },
            { icon: 'planet', label: 'Solar system' },
            { icon: 'sparkles', label: 'Big galaxy' },
          ],
        },
        {
          kind: 'order',
          prompt: 'Order these from smallest to largest.',
          items: [
            { id: 'earth', icon: 'earth', label: 'Earth' },
            { id: 'solar-system', icon: 'planet', label: 'Solar system' },
            { id: 'milky-way', icon: 'sparkles', label: 'Milky Way galaxy' },
          ],
          because: 'Earth sits inside our solar system, which sits inside the much larger Milky Way galaxy.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'icon-telescope',
          text: 'Small dwarf galaxies hold far fewer stars. A big galaxy like our Milky Way holds over a hundred billion.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'A telescope spots a spiral with billions of stars. What is it?',
          choices: [
            { icon: 'sparkles', label: 'A big galaxy' },
            {
              icon: 'planet',
              label: 'A solar system',
              whyWrong: 'A solar system holds one or a few stars with planets, not billions of stars.',
            },
            {
              icon: 'full-moon',
              label: 'A moon',
              whyWrong: 'A moon orbits a planet and does not contain stars.',
            },
          ],
          answer: 0,
          because: 'A big galaxy is a vast system of billions of stars bound by gravity.',
        },
        {
          kind: 'try',
          icon: 'sparkles',
          text: 'Sketch a spiral galaxy. Mark our solar system about halfway out from the center.',
        },
      ],
      because: 'A big galaxy holds billions of suns. Our solar system has just one.',
      paint: 'blank',
      allow: {
        title: ['star'],
        steps: {
          s0_text: ['star'],
          s0_v0: ['star'],
          s2_text: ['star'],
          s3_prompt: ['star'],
          s3_w1: ['star'],
          s3_w2: ['star'],
          s3_because: ['star'],
        },
      },
    },
    {
      id: 'exploring-space-band-9-12',
      band: 'band-9-12',
      title: 'Exploring space',
      demoIcon: 'planet',
      steps: [
        {
          kind: 'show',
          text: 'Scientists use different tools to study space from Earth, from orbit, and on planet surfaces.',
          visuals: [
            { icon: 'icon-telescope', label: 'Telescope' },
            { icon: 'rocket', label: 'Space probe' },
            { icon: 'icon-bot', label: 'Surface rover' },
          ],
        },
        {
          kind: 'match',
          prompt: 'Match each tool to the job it does best.',
          pairs: [
            {
              id: 'telescope-light',
              leftIcon: 'icon-telescope',
              leftLabel: 'Telescope',
              rightIcon: 'sparkles',
              rightLabel: 'Gathers distant light',
              whyWrong: 'Telescopes study light from faraway worlds without traveling there.',
            },
            {
              id: 'rover-rocks',
              leftIcon: 'icon-bot',
              leftLabel: 'Robotic rover',
              rightIcon: 'rock',
              rightLabel: 'Tests rocks up close',
              whyWrong: "Rovers drive on a planet's surface to drill and test rocks directly.",
            },
            {
              id: 'probe-flyby',
              leftIcon: 'rocket',
              leftLabel: 'Space probe',
              rightIcon: 'planet',
              rightLabel: 'Flies past far planets',
              whyWrong: 'Probes travel across space to photograph and measure distant worlds.',
            },
          ],
          because: 'Each tool gathers evidence from a different distance.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'icon-bot',
          text: 'Robots work in freezing temperatures without air or food, letting scientists test distant surfaces safely.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'Scientists want to drill rock samples on Mars. Which tool fits?',
          choices: [
            { icon: 'icon-bot', label: 'A robotic rover' },
            {
              icon: 'icon-telescope',
              label: 'A telescope on Earth',
              whyWrong: 'A telescope can gather light from Mars, but it cannot touch or drill rocks.',
            },
            {
              icon: 'balloon',
              label: 'A weather balloon',
              whyWrong: 'Weather balloons float in Earth air and cannot travel to Mars.',
            },
          ],
          answer: 0,
          because: 'A rover lands on Mars and uses tools to touch and drill rocks.',
        },
        {
          kind: 'try',
          icon: 'icon-bot',
          text: 'Design a rover for an icy moon. Draw its power source and sampling tools.',
        },
      ],
      because: 'A rover can touch and drill rocks. A telescope only looks from far away.',
      paint: 'blank',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-space', topicStringSpecs(topic));

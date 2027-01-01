import { defineStrings } from '../../../../strings/defineStrings.ts';
import { topicStringSpecs } from '../../buildTopic.ts';
import { topicSchema, type RawTopicInput } from '../../schema.ts';

// IDs belong to saved progress. Keep them stable when editing a lesson or changing its order.
export const topic = topicSchema.parse({
  id: 'drawing',
  title: 'Drawing',
  icon: 'paint-palette',
  lessons: [
    {
      id: 'round-lines-band-3-5',
      band: 'band-3-5',
      title: 'A round line',
      demoIcon: 'pencil',
      demo: 'I draw shapes. A triangle has corners. A square has corners. A circle is round.',
      question: 'Which shape has no corners?',
      choices: [
        ['shape-circle', 'Circle'],
        ['shape-triangle', 'Triangle'],
        ['window', 'Square'],
      ],
      answer: 0,
      because: 'A circle curves all around with no corners.',
      practice: 'Draw a circle in the air. Give it ears on paper.',
      paint: 'blank',
    },
    {
      id: 'thick-and-thin-band-3-5',
      band: 'band-3-5',
      title: 'Thick and thin lines',
      demoIcon: 'paintbrush',
      demo: 'A big brush makes a thick line. A small tip makes a thin line. A wavy line bends.',
      question: 'Which one is made by a big brush?',
      choices: [
        ['line-thick', 'Thick line'],
        ['line-thin', 'Thin line'],
        ['line-wavy', 'Wavy line'],
      ],
      answer: 0,
      because: 'A big brush leaves a thick, wide line.',
      practice: 'Paint a thick trunk and thin leaves. Try the studio or paper.',
      paint: 'blank',
    },
    {
      id: 'overlap-band-6-8',
      band: 'band-6-8',
      title: 'In front or behind',
      demoIcon: 'cat',
      demo: 'I draw a cat and ball in front of a box. They hide part of the box.',
      doIt: {
        kind: 'place',
        prompt: 'Put each one in front or behind.',
        items: [
          {
            id: 'cat',
            icon: 'cat',
            label: 'Cat',
            fits: ['front'],
          },
          {
            id: 'ball',
            icon: 'soccer-ball',
            label: 'Ball',
            fits: ['front'],
          },
          {
            id: 'box',
            icon: 'box',
            label: 'Box',
            fits: ['behind'],
          },
        ],
        targets: [
          {
            id: 'front',
            icon: 'layer-front',
            label: 'In front',
            capacity: 2,
          },
          {
            id: 'behind',
            icon: 'layer-behind',
            label: 'Behind',
            capacity: 1,
          },
        ],
      },
      because: 'The cat is in front, so it hides part of the box.',
      practice: 'Put one toy behind another. Draw only the parts you see.',
      paint: 'blank',
    },
    {
      id: 'near-and-far-band-6-8',
      band: 'band-6-8',
      title: 'Near and far',
      demoIcon: 'mountain',
      demo: 'Things close to you look big. Things far away look small. A cloud sits up high.',
      question: 'Which tree looks closer to you?',
      choices: [
        ['tree-near', 'The big tree'],
        ['tree-far', 'The small tree'],
        ['cloud', 'The cloud'],
      ],
      answer: 0,
      because: 'A tree close to you looks larger than one far away.',
      practice: 'Paint a big tree close up and a tiny tree far away. Try paper too.',
      paint: 'blank',
    },
    {
      id: 'warm-and-cool-colors-band-6-8',
      band: 'band-6-8',
      title: 'Warm and cool colors',
      demoIcon: 'paint-palette',
      steps: [
        {
          kind: 'show',
          text: 'Reds, oranges, and yellows feel warm like sunlight. Blues and greens feel cool like shade and water.',
          visuals: [
            { icon: 'sun', label: 'Warm colors' },
            { icon: 'wave', label: 'Cool colors' },
          ],
        },
        {
          kind: 'sort',
          prompt: 'Sort each picture into warm mood or cool mood.',
          groups: [
            { id: 'warm', icon: 'sun', label: 'Warm colors' },
            { id: 'cool', icon: 'snowflake', label: 'Cool colors' },
          ],
          items: [
            {
              id: 'sunflower',
              icon: 'sunflower',
              label: 'Yellow sunflower',
              group: 'warm',
              whyWrong: 'Bright yellow and orange are warm colors like sunlight.',
            },
            {
              id: 'fire-glow',
              icon: 'fire',
              label: 'Orange campfire',
              group: 'warm',
              whyWrong: 'Red and orange remind us of heat and fire.',
            },
            {
              id: 'ocean-wave',
              icon: 'wave',
              label: 'Blue ocean wave',
              group: 'cool',
              whyWrong: 'Blue is a cool color linked to water and sky.',
            },
            {
              id: 'green-leaf',
              icon: 'leaf',
              label: 'Shady green leaf',
              group: 'cool',
              whyWrong: 'Cool greens and blues feel calm and shady.',
            },
          ],
          because: 'Artists choose warm or cool color groups to set the mood of a picture.',
        },
        {
          kind: 'choose',
          prompt: 'Which colors make a calm, snowy winter mood?',
          choices: [
            { icon: 'snowflake', label: 'Cool blues and purples' },
            {
              icon: 'fire',
              label: 'Hot reds and oranges',
              whyWrong: 'Reds and oranges feel fiery and warm rather than chilly.',
            },
            {
              icon: 'sunflower',
              label: 'Bright sunny yellows',
              whyWrong: 'Sunny yellows feel warm like summer heat.',
            },
          ],
          answer: 0,
          because: 'Cool blues and purples make a picture feel crisp and chilly.',
        },
        {
          kind: 'try',
          icon: 'paint-palette',
          text: 'Paint one warm sunny scene and one cool ocean scene.',
        },
      ],
      because: 'Warm colors feel bright and cozy, while cool colors feel calm and chilly.',
      paint: 'blank',
    },
    {
      id: 'shading-band-9-12',
      band: 'band-9-12',
      title: 'Light and shade',
      demoIcon: 'sun',
      steps: [
        {
          kind: 'say',
          icon: 'sun',
          text: 'Shading turns a flat circle into a solid ball. The side facing the light stays bright while the opposite side turns darker.',
        },
        {
          kind: 'choose',
          prompt: 'If light comes from above, which part do you shade most?',
          choices: [
            { icon: 'arrow-down', label: 'The bottom' },
            {
              icon: 'arrow-up',
              label: 'The top',
              whyWrong: 'The top faces the light source, so it stays the brightest spot.',
            },
            {
              icon: 'shape-circle',
              label: 'The middle',
              whyWrong: 'The middle carries mid-tones, while the underside facing away is darkest.',
            },
          ],
          answer: 0,
          because: 'The bottom faces away from the light, so it sits in deepest shadow.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'pencil',
          text: 'Use one steady light direction across every object. That makes the whole scene feel solid and real.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'A lamp sits left of an apple. Where does its shadow fall?',
          choices: [
            { icon: 'arrow-right', label: 'To the right' },
            {
              icon: 'arrow-up',
              label: 'Straight into the air',
              whyWrong: 'Shadows fall along the surface opposite the light source.',
            },
            {
              icon: 'sun',
              label: 'Toward the left lamp',
              whyWrong: 'The apple blocks light traveling rightward, so its shadow stretches to the right.',
            },
          ],
          answer: 0,
          because: 'An object casts its shadow on the side opposite the light source.',
        },
        {
          kind: 'try',
          icon: 'sun',
          text: 'Set a ball or apple near a window. Sketch it, leaving the brightest highlight bare paper.',
        },
      ],
      because: 'The bottom faces away from the light, so it is darkest.',
      paint: 'blank',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-drawing', topicStringSpecs(topic));

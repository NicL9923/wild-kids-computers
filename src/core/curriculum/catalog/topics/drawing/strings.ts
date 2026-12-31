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
      id: 'shading-band-9-12',
      band: 'band-9-12',
      title: 'Light and shade',
      demoIcon: 'sun',
      demo: 'Light falls on a ball from the left. The left side looks bright and the right side looks darker.',
      question: 'If light comes from above, which part do you shade most?',
      choices: [
        ['arrow-down', 'The bottom'],
        ['arrow-up', 'The top'],
        ['shape-circle', 'The middle'],
      ],
      answer: 0,
      because: 'The bottom faces away from the light, so it is darkest.',
      practice: 'Set a ball near a window. Sketch it, leaving the brightest spot bare.',
      paint: 'blank',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-drawing', topicStringSpecs(topic));

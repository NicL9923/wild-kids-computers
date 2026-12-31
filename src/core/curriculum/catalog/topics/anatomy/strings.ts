import { defineStrings } from '../../../../strings/defineStrings.ts';
import { topicStringSpecs } from '../../buildTopic.ts';
import { topicSchema, type RawTopicInput } from '../../schema.ts';

// IDs belong to saved progress. Keep them stable when editing a lesson or changing its order.
export const topic = topicSchema.parse({
  id: 'anatomy',
  title: 'Anatomy',
  icon: 'bone',
  lessons: [
    {
      id: 'five-senses-band-3-5',
      band: 'band-3-5',
      title: 'Five senses',
      demoIcon: 'eye',
      demo: 'Your eyes see and your ears hear. Your nose smells, your tongue tastes and your skin feels.',
      question: 'What helps you hear a bird?',
      choices: [
        ['ear', 'Ears'],
        ['nose', 'Nose'],
        ['eye', 'Eyes'],
      ],
      answer: 0,
      because: 'Your ears catch sounds, so you can hear.',
      practice: 'With a grown-up, find something soft to feel and something to hear.',
    },
    {
      id: 'skeleton-band-6-8',
      band: 'band-6-8',
      title: 'Your skeleton',
      demoIcon: 'bone',
      demo: 'Your skeleton is a frame of bones. Your ribs curve around your chest. Your skull covers your brain.',
      question: 'Which bones protect your heart?',
      choices: [
        ['organ-ribs', 'Ribs'],
        ['organ-skull', 'Skull'],
        ['foot', 'Toes'],
      ],
      answer: 0,
      because: 'Your ribs form a strong cage around your heart and lungs.',
      practice: 'Draw a face. Sketch the skull under it with spaces for the eyes.',
      paint: 'blank',
    },
    {
      id: 'muscles-band-6-8',
      band: 'band-6-8',
      title: 'Muscles that pull',
      demoIcon: 'person',
      steps: [
        {
          kind: 'say',
          icon: 'person',
          text: 'Your bones give your arm shape, and muscles attach to those bones.',
        },
        {
          kind: 'predict',
          prompt: 'When you bend your elbow, what happens to your muscle?',
          choices: [
            ['arm', 'It gets shorter'],
            ['bone', 'It gets longer'],
          ],
          revealIcon: 'arm',
          reveal: 'It gets shorter and firmer. A muscle pulls on your forearm bone to bend your arm.',
        },
        {
          kind: 'choose',
          prompt: 'How does a muscle move a bone?',
          choices: [
            { icon: 'arm', label: 'By pulling it' },
            {
              icon: 'bone',
              label: 'By pushing it',
              whyWrong: 'Muscles only pull. Another muscle pulls the bone back.',
            },
            {
              icon: 'tooth',
              label: 'Bones move alone',
              whyWrong: 'Bones cannot move on their own. Muscles pull them.',
            },
          ],
          answer: 0,
          because: 'Muscles get shorter to pull. Bones cannot pull by themselves.',
        },
        {
          kind: 'try',
          icon: 'arm',
          text: 'If comfortable, rest a hand on your upper arm. Feel what changes as you bend your elbow.',
        },
      ],
      because: 'Muscles get shorter to pull. Bones cannot pull by themselves.',
    },
    {
      id: 'organs-band-9-12',
      band: 'band-9-12',
      title: 'Organs working together',
      demoIcon: 'organ-lungs',
      steps: [
        {
          kind: 'show',
          text: 'Lungs take in oxygen, the heart pumps blood, and muscles use it to move.',
          visuals: [
            { icon: 'organ-lungs', label: 'Lungs' },
            { icon: 'heart', label: 'Heart' },
            { icon: 'leg', label: 'Muscles' },
          ],
        },
        {
          kind: 'order',
          prompt: 'Put the trip oxygen takes in order.',
          items: [
            { id: 'lungs', icon: 'organ-lungs', label: 'Air enters lungs' },
            { id: 'heart', icon: 'heart', label: 'Heart pumps blood' },
            { id: 'muscles', icon: 'leg', label: 'Muscles get oxygen' },
          ],
          because: 'Oxygen enters blood in your lungs, and your heart pumps it to your muscles.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'heart',
          text: 'Muscles burn more fuel when you run, so they need oxygen faster than when you sit.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'You sprint across a field. Why do you breathe and pump faster?',
          choices: [
            { icon: 'heart', label: 'To send muscles more oxygen' },
            {
              icon: 'organ-brain',
              label: 'To cool your brain down',
              whyWrong: 'Faster breathing brings in extra oxygen, not cold air for your brain.',
            },
            {
              icon: 'bone',
              label: 'To make your bones heavier',
              whyWrong: 'Bones stay the same weight. Running muscles need more oxygen.',
            },
          ],
          answer: 0,
          because: 'Your lungs and heart speed up together to deliver oxygen to busy muscles.',
        },
        {
          kind: 'try',
          icon: 'heart',
          text: 'Draw lungs, a heart and a leg. Add arrows to trace the trip oxygen takes.',
        },
      ],
      because: 'Your heart is a pump that pushes blood through your body.',
      paint: 'blank',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-anatomy', topicStringSpecs(topic));

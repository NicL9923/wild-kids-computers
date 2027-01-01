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
      steps: [
        {
          kind: 'show',
          text: 'Your skeleton holds you up and shields soft organs inside your body.',
          visuals: [
            { icon: 'organ-skull', label: 'Skull' },
            { icon: 'organ-ribs', label: 'Ribs' },
            { icon: 'bone', label: 'Leg bones' },
          ],
        },
        {
          kind: 'choose',
          prompt: 'Which bones protect your heart?',
          choices: [
            { icon: 'organ-ribs', label: 'Ribs' },
            {
              icon: 'organ-skull',
              label: 'Skull',
              whyWrong: 'Your skull sits in your head and protects your brain.',
            },
            {
              icon: 'leg',
              label: 'Leg bones',
              whyWrong: 'Leg bones help you stand and walk, not shield your chest.',
            },
          ],
          answer: 0,
          because: 'Your ribs form a strong cage around your heart and lungs.',
        },
        {
          kind: 'match',
          prompt: 'Match each bone to its main job.',
          pairs: [
            {
              id: 'skull-brain',
              leftIcon: 'organ-skull',
              leftLabel: 'Skull',
              rightIcon: 'organ-brain',
              rightLabel: 'Protects brain',
              whyWrong: 'Your skull surrounds and shields your brain.',
            },
            {
              id: 'ribs-lungs',
              leftIcon: 'organ-ribs',
              leftLabel: 'Ribs',
              rightIcon: 'organ-lungs',
              rightLabel: 'Protects lungs',
              whyWrong: 'Your ribs curve around your chest to shield your lungs.',
            },
            {
              id: 'legs-walk',
              leftIcon: 'leg',
              leftLabel: 'Leg bones',
              rightIcon: 'walking',
              rightLabel: 'Helps you walk',
              whyWrong: 'Strong leg bones support your body when you walk.',
            },
          ],
          because: 'Different bones have shapes that match their jobs.',
        },
        {
          kind: 'try',
          icon: 'organ-skull',
          text: 'Draw a face. Sketch the skull under it with spaces for the eyes.',
        },
      ],
      because: 'Your ribs form a strong cage around your heart and lungs.',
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
      id: 'digestion-band-6-8',
      band: 'band-6-8',
      title: 'How food fuels you',
      demoIcon: 'apple',
      steps: [
        {
          kind: 'say',
          icon: 'apple',
          text: 'Digestion breaks food into tiny pieces your body can use for energy and growth.',
        },
        {
          kind: 'order',
          prompt: 'Put a bite of food in order.',
          items: [
            { id: 'chew', icon: 'tooth', label: 'Teeth chew food' },
            { id: 'stomach', icon: 'bowl', label: 'Stomach mixes food' },
            { id: 'absorb', icon: 'heart', label: 'Blood carries nutrients' },
          ],
          because:
            'Chewing starts digestion, your stomach breaks food down, and your intestines pass nutrients to blood.',
        },
        {
          kind: 'choose',
          prompt: 'Why does chewing food well help your body?',
          choices: [
            { icon: 'tooth', label: 'Smaller pieces digest easier' },
            {
              icon: 'organ-lungs',
              label: 'Food goes to lungs',
              whyWrong: 'Air goes to your lungs. Food travels down your food tube to your stomach.',
            },
            {
              icon: 'bone',
              label: 'Teeth turn food to air',
              whyWrong: 'Food stays food. Teeth break it into smaller pieces for your stomach.',
            },
          ],
          answer: 0,
          because: 'Chewing makes smaller pieces so your stomach and intestines can pull out nutrients.',
        },
        {
          kind: 'try',
          icon: 'apple',
          text: 'Next snack time, notice how your teeth and tongue soften each bite before you swallow.',
        },
      ],
      because: 'Digestion breaks food down so blood can carry nutrients to your body.',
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
    {
      id: 'brain-and-nerves-band-9-12',
      band: 'band-9-12',
      title: 'Brain and nerves',
      demoIcon: 'organ-brain',
      steps: [
        {
          kind: 'show',
          text: 'Senses gather clues, nerves carry fast signals to the brain, and the brain tells muscles how to act.',
          visuals: [
            { icon: 'eye', label: 'Senses' },
            { icon: 'lightning', label: 'Nerve signals' },
            { icon: 'organ-brain', label: 'Brain' },
          ],
        },
        {
          kind: 'order',
          prompt: 'Put catching a ball in signal order.',
          items: [
            { id: 'see', icon: 'eye', label: 'Your eyes spot the ball' },
            { id: 'to-brain', icon: 'lightning', label: 'Nerves tell the brain' },
            { id: 'decide', icon: 'organ-brain', label: 'Brain plans a reach' },
            { id: 'catch', icon: 'hand', label: 'Hands move to catch' },
          ],
          because: 'Signals travel from sense organs to the brain, then out along nerves to muscles.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'organ-brain',
          text: 'Nerves carry tiny electrical messages in fractions of a second, letting you react before a ball drops.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'You hear a bike bell and step aside. What linked them?',
          choices: [
            { icon: 'organ-brain', label: 'Nerves and your brain' },
            {
              icon: 'organ-ribs',
              label: 'Your ribs and skull',
              whyWrong: 'Bones protect organs and give support, while nerves carry messages to muscles.',
            },
            {
              icon: 'organ-lungs',
              label: 'Air in your lungs',
              whyWrong: 'Lungs bring in oxygen, while nerves and the brain process sound and guide movement.',
            },
          ],
          answer: 0,
          because: 'Nerves carry the sound message from your ears to your brain, which directs your legs.',
        },
        {
          kind: 'try',
          icon: 'organ-brain',
          text: 'Have a partner drop a paper ruler between your open fingers. Notice how fast you react.',
        },
      ],
      because: 'Nerves carry messages between your senses, your brain, and your muscles.',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-anatomy', topicStringSpecs(topic));

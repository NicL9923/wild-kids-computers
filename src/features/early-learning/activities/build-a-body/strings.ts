import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('build-a-body', {
  title: { text: 'Build a body' },
  goal: { text: 'Learns how the parts of a body fit together.', silent: 'parent' },
  instruction: { text: 'Put the body together.' },
  head: { text: 'The head.' },
  torso: { text: 'The middle of the body.' },
  arm: { text: 'An arm.' },
  hand: { text: 'A hand.' },
  leg: { text: 'A leg.' },
  done: { text: 'That is a whole body.' },
  // Read by screen readers only.
  parts: { text: 'Loose parts', silent: 'decorative' },
  places: { text: 'The body', silent: 'decorative' },
  'place-head': { text: 'Where the head goes', silent: 'decorative' },
  'place-torso': { text: 'Where the middle goes', silent: 'decorative' },
  'place-arm': { text: 'Where an arm goes', silent: 'decorative' },
  'place-hand': { text: 'Where a hand goes', silent: 'decorative' },
  'place-leg': { text: 'Where a leg goes', silent: 'decorative' },
});

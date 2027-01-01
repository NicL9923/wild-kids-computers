import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('robot-event-loops', {
  title: { text: 'Events and loops' },
  goal: { text: 'Combines event triggers with loops, turns, and choices to draw pictures.', silent: 'parent' },
  instruction: { text: 'Build blocks for each trigger, then press the robot and press Space to run them.' },
  instructionTouch: { text: 'Build blocks for each trigger, then tap the robot and the Space button to run them.' },
  finishLine: { text: 'You combined events with loops and choices.' },
  togetherLine: { text: 'Invent two hand signals that each start a short repeating dance move.' },
  triggers: { text: 'Event triggers', silent: 'decorative' },
});

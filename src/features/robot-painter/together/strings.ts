import { defineStrings } from '../../../core/strings/defineStrings.ts';

/**
 * One thing a grown-up can do with a child after each of these activities, by activity id. The
 * parent corner offers it on the overview. Adults read them, so they are silent.
 */
export const strings = defineStrings('together-robot-painter', {
  'robot-first-steps': { text: 'Be the robot: they give you steps and turns, and you walk them.', silent: 'parent' },
  'robot-patterns': { text: 'Find a repeating pattern in tiles or fabric and say what repeats.', silent: 'parent' },
  'robot-inventor': { text: 'Walk a square and then a triangle together, saying each turn aloud.', silent: 'parent' },
  'robot-events': { text: 'Play a clap game: one clap takes a step, two claps turn around.', silent: 'parent' },
  'robot-choices': {
    text: 'Spot if-then choices on a walk, such as turning when a puddle blocks the path.',
    silent: 'parent',
  },
  'robot-new-pictures': {
    text: 'Take turns drawing a quick three-step path on paper for each other to copy.',
    silent: 'parent',
  },
  'robot-free-draw': { text: 'Ask them what their robot drew and how they told it to.', silent: 'parent' },
});

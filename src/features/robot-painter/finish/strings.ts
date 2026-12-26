import { defineStrings } from '../../../core/strings/defineStrings.ts';

/**
 * One short spoken line per robot-painter activity about what the child just did. The finish
 * screen says it after "All done." A registry test fails when an activity has none.
 */
export const strings = defineStrings('finish-robot-painter', {
  'robot-first-steps': { text: 'You guided the robot with blocks.' },
  'robot-patterns': { text: 'You drew patterns with repeat blocks.' },
  'robot-inventor': { text: 'You made your own robot blocks.' },
  'robot-events': { text: 'You gave the robot actions to run.' },
  'robot-choices': { text: 'You taught the robot to make choices.' },
  'robot-new-pictures': { text: 'You drew new pictures with the robot.' },
  'robot-free-draw': { text: 'You painted freely with the robot.' },
});

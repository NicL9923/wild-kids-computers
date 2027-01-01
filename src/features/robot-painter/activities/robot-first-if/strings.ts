import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('robot-first-if', {
  title: { text: 'First robot choices' },
  goal: { text: 'Uses an if block with arrows so one program works on two boards.', silent: 'parent' },
  instruction: { text: 'Put an if block with arrows so the robot reaches the flower on both boards.' },
  finishLine: { text: 'You taught the robot to check the path before moving.' },
  togetherLine: { text: 'Play a walk game: if there is a crack on the path, take one step around it.' },
});

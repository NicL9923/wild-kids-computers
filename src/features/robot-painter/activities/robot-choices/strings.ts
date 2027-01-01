import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('robot-choices', {
  title: { text: 'If the robot meets a rock' },
  goal: { text: 'Uses an if block so one program solves different boards.', silent: 'parent' },
  instruction: { text: 'Put an if block in one program so the robot reaches the flower on every board.' },
  instructionRepeatUntil: { text: 'Use repeat until so the robot reaches the flower on every board.' },
  introIfRock: { text: 'The if rock block runs what is inside it only when a rock is right ahead.' },
  introIfTile: { text: 'The if red tile block runs what is inside it only when the robot stands on a red tile.' },
  introIfElse: {
    text: 'If a rock is ahead, the robot runs the first part. Otherwise, it runs the second part.',
  },
  introRepeatUntil: { text: 'Repeat until keeps going until the robot reaches the flower.' },
  hintNoneReached: { text: 'The robot did not reach a flower yet. Watch every board.' },
  hintNotAll: { text: 'The robot reached some flowers, not all of them. Watch every board.' },
  hintBumpedRock: { text: 'A robot bumped into a rock. Try an if block to go around it.' },
});

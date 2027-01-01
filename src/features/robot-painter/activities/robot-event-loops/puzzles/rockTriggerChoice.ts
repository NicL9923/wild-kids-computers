import { defineEventLoopPuzzle } from '../../../engine/events.ts';
import { draft as d } from '../../../engine/program.ts';
import { colors, turns } from '../../../engine/toolbox.ts';
import { buildProgram } from '../../../engine/validate.ts';

/** Step 5: Events + loops + `if` together — Robot follows rocks around three corners, Space finishes a red banner. */
export default defineEventLoopPuzzle({
  id: 'rockTriggerChoice',
  order: 5,
  canvas: { width: 7, height: 6 },
  start: { x: 1, y: 5, heading: 90 },
  rocks: [
    { x: 5, y: 5 },
    { x: 4, y: 0 },
    { x: 1, y: 1 },
  ],
  toolbox: [
    { kind: 'forward', distances: [1] },
    ...turns([90]),
    { kind: 'repeat' },
    { kind: 'if', condition: 'rock-ahead' },
    ...colors('red'),
  ],
  blockLimit: 5,
  fireOrder: ['robot', 'second'],
  solution: {
    robot: buildProgram([d.repeat(11, [d.ifBlock('rock-ahead', [d.turnLeft(90)]), d.forward(1)])]),
    second: buildProgram([d.color('red'), d.turnRight(90), d.repeat(2, [d.forward(1)])]),
  },
  starting: {
    robot: buildProgram([]),
    second: buildProgram([]),
  },
});

import { defineEventLoopPuzzle } from '../../../engine/events.ts';
import { draft as d } from '../../../engine/program.ts';
import { colors, turns } from '../../../engine/toolbox.ts';
import { buildProgram } from '../../../engine/validate.ts';

/** Step 5: Events + loops + `if` together — Robot avoids a rock, Space finishes a red banner. */
export default defineEventLoopPuzzle({
  id: 'rockTriggerChoice',
  order: 5,
  canvas: { width: 8, height: 6 },
  start: { x: 1, y: 4, heading: 90 },
  rocks: [{ x: 4, y: 4 }],
  toolbox: [
    { kind: 'forward', distances: [1, 2] },
    ...turns([90]),
    { kind: 'repeat' },
    { kind: 'if', condition: 'rock-ahead' },
    ...colors('blue', 'red'),
  ],
  blockLimit: 6,
  fireOrder: ['robot', 'second'],
  solution: {
    robot: buildProgram([d.repeat(4, [d.ifBlock('rock-ahead', [d.turnLeft(90)]), d.forward(1)])]),
    second: buildProgram([d.color('red'), d.forward(2)]),
  },
  starting: {
    robot: buildProgram([]),
    second: buildProgram([]),
  },
});

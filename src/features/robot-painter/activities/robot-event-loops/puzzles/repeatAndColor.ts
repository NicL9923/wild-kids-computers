import { defineEventLoopPuzzle } from '../../../engine/events.ts';
import { draft as d } from '../../../engine/program.ts';
import { colors, turns } from '../../../engine/toolbox.ts';
import { buildProgram } from '../../../engine/validate.ts';

/** Step 2: Robot draws a blue triangle; Space draws an opposite green triangle. Either order solves it. */
export default defineEventLoopPuzzle({
  id: 'repeatAndColor',
  order: 2,
  canvas: { width: 10, height: 10 },
  start: { x: 5, y: 5, heading: 0 },
  toolbox: [
    { kind: 'forward', distances: [3, 4] },
    ...turns([120, 180]),
    { kind: 'repeat' },
    ...colors('blue', 'green'),
  ],
  blockLimit: 7,
  fireOrder: ['robot', 'second'],
  solution: {
    robot: buildProgram([d.color('blue'), d.repeat(3, [d.forward(3), d.turnRight(120)])]),
    second: buildProgram([
      d.color('green'),
      d.turnRight(180),
      d.repeat(3, [d.forward(3), d.turnRight(120)]),
      d.turnRight(180),
    ]),
  },
  starting: {
    robot: buildProgram([]),
    second: buildProgram([]),
  },
});

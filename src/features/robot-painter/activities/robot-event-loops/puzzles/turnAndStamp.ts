import { defineEventLoopPuzzle } from '../../../engine/events.ts';
import { draft as d } from '../../../engine/program.ts';
import { turns } from '../../../engine/toolbox.ts';
import { buildProgram } from '../../../engine/validate.ts';

/** Step 4: Robot stamps one square, Space turns 90°. Fire them in turns to make a four-square pinwheel. */
export default defineEventLoopPuzzle({
  id: 'turnAndStamp',
  order: 4,
  canvas: { width: 10, height: 10 },
  start: { x: 5, y: 5, heading: 0 },
  toolbox: [{ kind: 'forward', distances: [3] }, ...turns([90]), { kind: 'repeat' }],
  blockLimit: 5,
  fireOrder: ['robot', 'second', 'robot', 'second', 'robot', 'second', 'robot'],
  solution: {
    robot: buildProgram([d.repeat(4, [d.forward(3), d.turnRight(90)])]),
    second: buildProgram([d.turnRight(90)]),
  },
  starting: {
    robot: buildProgram([d.repeat(4, [d.forward(3), d.turnRight(90)])]),
    second: buildProgram([]),
  },
});

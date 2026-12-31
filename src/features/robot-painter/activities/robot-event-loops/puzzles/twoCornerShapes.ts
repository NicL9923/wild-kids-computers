import { defineEventLoopPuzzle } from '../../../engine/events.ts';
import { draft as d } from '../../../engine/program.ts';
import { colors, turns } from '../../../engine/toolbox.ts';
import { buildProgram } from '../../../engine/validate.ts';

/** Step 1: Robot draws a blue square up-right; Space draws a red square down-left. Either order works! */
export default defineEventLoopPuzzle({
  id: 'twoCornerShapes',
  order: 1,
  canvas: { width: 10, height: 10 },
  start: { x: 5, y: 5, heading: 0 },
  toolbox: [{ kind: 'forward', distances: [2, 3] }, ...turns([90, 180]), { kind: 'repeat' }, ...colors('blue', 'red')],
  blockLimit: 7,
  fireOrder: ['robot', 'second'],
  solution: {
    robot: buildProgram([d.color('blue'), d.repeat(4, [d.forward(3), d.turnRight(90)])]),
    second: buildProgram([
      d.color('red'),
      d.turnRight(180),
      d.repeat(4, [d.forward(3), d.turnRight(90)]),
      d.turnRight(180),
    ]),
  },
  starting: {
    robot: buildProgram([d.color('blue'), d.repeat(4, [d.forward(3), d.turnRight(90)])]),
    second: buildProgram([]),
  },
});

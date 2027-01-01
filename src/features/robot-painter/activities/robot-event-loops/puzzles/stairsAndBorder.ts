import { defineEventLoopPuzzle } from '../../../engine/events.ts';
import { draft as d } from '../../../engine/program.ts';
import { arrows, colors } from '../../../engine/toolbox.ts';
import { buildProgram } from '../../../engine/validate.ts';

/** Step 3: Robot climbs blue stairs with a repeat; Space finishes a red top edge. */
export default defineEventLoopPuzzle({
  id: 'stairsAndBorder',
  order: 3,
  canvas: { width: 8, height: 6 },
  start: { x: 1, y: 5, heading: 0 },
  toolbox: [...arrows('up', 'right'), { kind: 'repeat' }, ...colors('blue', 'red')],
  blockLimit: 6,
  fireOrder: ['robot', 'second'],
  solution: {
    robot: buildProgram([d.color('blue'), d.repeat(3, [d.up(), d.right()])]),
    second: buildProgram([d.color('red'), d.repeat(3, [d.right()])]),
  },
  starting: {
    robot: buildProgram([]),
    second: buildProgram([]),
  },
});

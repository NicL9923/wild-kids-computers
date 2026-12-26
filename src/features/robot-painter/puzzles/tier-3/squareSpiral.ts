import { draft as d } from '../../engine/program.ts';
import { definePuzzle } from '../../engine/puzzle.ts';
import { turns } from '../../engine/toolbox.ts';
import { buildProgram } from '../../engine/validate.ts';

/** Variable puzzle: repeat a growing `size` eight times to draw a square spiral. */
export default definePuzzle({
  id: 'squareSpiral',
  tier: 'tier-3',
  order: 15,
  kind: 'build',
  canvas: { width: 16, height: 14 },
  start: { x: 7, y: 6 },
  toolbox: [
    { kind: 'forward', distances: [1, 2, 3, 4] },
    { kind: 'forward-size' },
    { kind: 'set-size', values: [1, 2, 3] },
    { kind: 'change-size', deltas: [1, 2] },
    ...turns([90]),
    { kind: 'repeat' },
  ],
  blockLimit: 6,
  solution: buildProgram([d.repeat(8, [d.forwardSize(), d.turnRight(90), d.changeSize(1)])]),
});

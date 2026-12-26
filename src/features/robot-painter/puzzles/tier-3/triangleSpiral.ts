import { draft as d } from '../../engine/program.ts';
import { definePuzzle } from '../../engine/puzzle.ts';
import { turns } from '../../engine/toolbox.ts';
import { buildProgram } from '../../engine/validate.ts';

/** Variable puzzle: turn 120 degrees while growing `size` by 2 to draw a triangle spiral. */
export default definePuzzle({
  id: 'triangleSpiral',
  tier: 'tier-3',
  order: 17,
  kind: 'build',
  canvas: { width: 24, height: 20 },
  start: { x: 10, y: 10 },
  toolbox: [
    { kind: 'forward', distances: [2, 4, 6] },
    { kind: 'forward-size' },
    { kind: 'set-size', values: [1, 2, 3, 4] },
    { kind: 'change-size', deltas: [1, 2, 3] },
    ...turns([60, 90, 120]),
    { kind: 'repeat' },
  ],
  blockLimit: 7,
  solution: buildProgram([d.setSize(2), d.repeat(7, [d.forwardSize(), d.turnRight(120), d.changeSize(2)])]),
});

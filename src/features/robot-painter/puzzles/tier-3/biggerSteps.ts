import { draft as d } from '../../engine/program.ts';
import { definePuzzle } from '../../engine/puzzle.ts';
import { turns } from '../../engine/toolbox.ts';
import { buildProgram } from '../../engine/validate.ts';

/** Variable puzzle: start `size` at 2 and grow it by 2 on each side. */
export default definePuzzle({
  id: 'biggerSteps',
  tier: 'tier-3',
  order: 16,
  kind: 'build',
  canvas: { width: 18, height: 16 },
  start: { x: 7, y: 8 },
  toolbox: [
    { kind: 'forward', distances: [2, 4, 6] },
    { kind: 'forward-size' },
    { kind: 'set-size', values: [1, 2, 3, 4] },
    { kind: 'change-size', deltas: [1, 2, 3] },
    ...turns([90]),
    { kind: 'repeat' },
  ],
  blockLimit: 7,
  solution: buildProgram([d.setSize(2), d.repeat(5, [d.forwardSize(), d.turnRight(90), d.changeSize(2)])]),
});

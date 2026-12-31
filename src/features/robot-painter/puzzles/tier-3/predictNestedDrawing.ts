import { draft as d } from '../../engine/program.ts';
import { definePuzzle } from '../../engine/puzzle.ts';
import { turns } from '../../engine/toolbox.ts';
import { buildProgram } from '../../engine/validate.ts';

/** Tier 3 predict puzzle: pick which drawing a nested loop of squares will make. */
export default definePuzzle({
  id: 'predictNestedDrawing',
  tier: 'tier-3',
  order: 21,
  kind: 'predict',
  canvas: { width: 16, height: 16 },
  start: { x: 8, y: 8, heading: 0 },
  toolbox: [{ kind: 'forward', distances: [3] }, ...turns([90]), { kind: 'repeat' }],
  blockLimit: 5,
  solution: buildProgram([d.repeat(4, [d.repeat(4, [d.forward(3), d.turnRight(90)]), d.turnRight(90)])]),
  predict: {
    kind: 'drawing',
    decoy: buildProgram([d.repeat(4, [d.forward(5), d.turnRight(90)])]),
    correctFirst: true,
  },
});

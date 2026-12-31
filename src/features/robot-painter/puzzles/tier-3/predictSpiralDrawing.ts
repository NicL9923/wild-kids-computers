import { draft as d } from '../../engine/program.ts';
import { definePuzzle } from '../../engine/puzzle.ts';
import { turns } from '../../engine/toolbox.ts';
import { buildProgram } from '../../engine/validate.ts';

/** Tier 3 predict puzzle: pick which drawing a growing `size` spiral will make. */
export default definePuzzle({
  id: 'predictSpiralDrawing',
  tier: 'tier-3',
  order: 22,
  kind: 'predict',
  canvas: { width: 16, height: 16 },
  start: { x: 8, y: 8, heading: 0 },
  toolbox: [
    { kind: 'forward-size' },
    { kind: 'set-size', values: [1] },
    { kind: 'change-size', deltas: [1] },
    ...turns([90]),
    { kind: 'repeat' },
  ],
  blockLimit: 5,
  solution: buildProgram([d.setSize(1), d.repeat(6, [d.forwardSize(), d.turnRight(90), d.changeSize(1)])]),
  predict: {
    kind: 'drawing',
    decoy: buildProgram([d.setSize(4), d.repeat(4, [d.forwardSize(), d.turnRight(90)])]),
    correctFirst: false,
  },
});

import { draft as d } from '../../engine/program.ts';
import { definePuzzle } from '../../engine/puzzle.ts';
import { arrows } from '../../engine/toolbox.ts';
import { buildProgram } from '../../engine/validate.ts';

/** Tier 2 predict puzzle: pick which of two stair drawings the repeat program will make. */
export default definePuzzle({
  id: 'predictRepeatDrawing',
  tier: 'tier-2',
  order: 14,
  kind: 'predict',
  canvas: { width: 6, height: 6 },
  start: { x: 1, y: 3 },
  toolbox: [...arrows(), { kind: 'repeat' }],
  blockLimit: 3,
  solution: buildProgram([d.repeat(3, [d.right(), d.up()])]),
  predict: {
    kind: 'drawing',
    decoy: buildProgram([d.repeat(3, [d.right(), d.down()])]),
    correctFirst: false,
  },
});

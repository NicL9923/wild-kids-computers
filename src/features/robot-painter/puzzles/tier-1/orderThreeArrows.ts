import { draft as d } from '../../engine/program.ts';
import { definePuzzle } from '../../engine/puzzle.ts';
import { arrows } from '../../engine/toolbox.ts';
import { buildProgram } from '../../engine/validate.ts';

/** Tier 1 scrambled puzzle: three arrows in the wrong order, no extra blocks. */
export default definePuzzle({
  id: 'orderThreeArrows',
  tier: 'tier-1',
  order: 14,
  kind: 'order',
  canvas: { width: 4, height: 3 },
  start: { x: 1, y: 2 },
  toolbox: arrows(),
  blockLimit: 3,
  solution: buildProgram([d.up(), d.right(), d.down()]),
  startingProgram: buildProgram([d.right(), d.down(), d.up()]),
});

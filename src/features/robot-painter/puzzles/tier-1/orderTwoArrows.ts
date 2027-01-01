import { draft as d } from '../../engine/program.ts';
import { definePuzzle } from '../../engine/puzzle.ts';
import { arrows } from '../../engine/toolbox.ts';
import { buildProgram } from '../../engine/validate.ts';

/** Tier 1 scrambled puzzle: two arrows in the wrong order, no extra blocks. */
export default definePuzzle({
  id: 'orderTwoArrows',
  tier: 'tier-1',
  order: 13,
  kind: 'order',
  canvas: { width: 4, height: 3 },
  start: { x: 1, y: 2 },
  toolbox: arrows(),
  blockLimit: 2,
  solution: buildProgram([d.up(), d.right()]),
  startingProgram: buildProgram([d.right(), d.up()]),
});

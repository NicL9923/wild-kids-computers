import { draft as d } from '../../engine/program.ts';
import { definePuzzle } from '../../engine/puzzle.ts';
import { arrows } from '../../engine/toolbox.ts';
import { buildProgram } from '../../engine/validate.ts';

/** Tier 1 fix puzzle: one arrow points the wrong way. */
export default definePuzzle({
  id: 'fixOneArrow',
  tier: 'tier-1',
  order: 11,
  kind: 'fix',
  canvas: { width: 5, height: 3 },
  start: { x: 2, y: 2 },
  toolbox: arrows(),
  blockLimit: 3,
  solution: buildProgram([d.up(), d.right(), d.down()]),
  startingProgram: buildProgram([d.up(), d.left(), d.down()]),
});

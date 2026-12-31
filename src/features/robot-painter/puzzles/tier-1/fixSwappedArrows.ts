import { draft as d } from '../../engine/program.ts';
import { definePuzzle } from '../../engine/puzzle.ts';
import { arrows } from '../../engine/toolbox.ts';
import { buildProgram } from '../../engine/validate.ts';

/** Tier 1 fix puzzle: two neighboring arrows are swapped. */
export default definePuzzle({
  id: 'fixSwappedArrows',
  tier: 'tier-1',
  order: 12,
  kind: 'fix',
  intro: 'fix-swapped',
  canvas: { width: 5, height: 4 },
  start: { x: 1, y: 3 },
  toolbox: arrows(),
  blockLimit: 4,
  solution: buildProgram([d.up(), d.up(), d.right(), d.right()]),
  startingProgram: buildProgram([d.up(), d.right(), d.up(), d.right()]),
});

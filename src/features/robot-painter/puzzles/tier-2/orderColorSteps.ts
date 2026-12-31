import { draft as d } from '../../engine/program.ts';
import { definePuzzle } from '../../engine/puzzle.ts';
import { arrows, colors } from '../../engine/toolbox.ts';
import { buildProgram } from '../../engine/validate.ts';

/** Tier 2 scrambled puzzle: arrows and color blocks in the wrong order. */
export default definePuzzle({
  id: 'orderColorSteps',
  tier: 'tier-2',
  order: 11,
  kind: 'order',
  canvas: { width: 5, height: 4 },
  start: { x: 1, y: 3 },
  toolbox: [...arrows(), ...colors('red', 'blue')],
  blockLimit: 6,
  solution: buildProgram([d.color('red'), d.right(), d.right(), d.color('blue'), d.up(), d.up()]),
  startingProgram: buildProgram([d.color('blue'), d.right(), d.color('red'), d.up(), d.right(), d.up()]),
});

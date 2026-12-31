import { draft as d } from '../../engine/program.ts';
import { definePuzzle } from '../../engine/puzzle.ts';
import { arrows, colors } from '../../engine/toolbox.ts';
import { buildProgram } from '../../engine/validate.ts';

/** Tier 2 scrambled puzzle: repeat block and flag pieces out of order. */
export default definePuzzle({
  id: 'orderRepeatFlag',
  tier: 'tier-2',
  order: 12,
  kind: 'order',
  canvas: { width: 5, height: 5 },
  start: { x: 1, y: 4 },
  toolbox: [...arrows(), { kind: 'repeat' }, ...colors('red')],
  blockLimit: 5,
  solution: buildProgram([d.repeat(3, [d.up()]), d.color('red'), d.right(), d.right()]),
  startingProgram: buildProgram([d.color('red'), d.right(), d.repeat(3, [d.up()]), d.right()]),
});

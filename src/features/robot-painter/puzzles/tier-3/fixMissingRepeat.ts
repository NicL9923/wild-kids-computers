import { draft as d } from '../../engine/program.ts';
import { definePuzzle } from '../../engine/puzzle.ts';
import { turns } from '../../engine/toolbox.ts';
import { buildProgram } from '../../engine/validate.ts';

/** Tier 3 fix puzzle: one repeat too few leaves the hexagon open. */
export default definePuzzle({
  id: 'fixMissingRepeat',
  tier: 'tier-3',
  order: 12,
  kind: 'fix',
  canvas: { width: 18, height: 12 },
  start: { x: 5, y: 8 },
  toolbox: [{ kind: 'forward', distances: [3, 4, 5] }, ...turns([60, 90, 120]), { kind: 'repeat' }],
  blockLimit: 6,
  solution: buildProgram([d.repeat(6, [d.forward(4), d.turnRight(60)])]),
  startingProgram: buildProgram([d.repeat(5, [d.forward(4), d.turnRight(60)])]),
});

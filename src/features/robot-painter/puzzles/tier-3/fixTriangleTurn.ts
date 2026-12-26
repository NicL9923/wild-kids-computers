import { draft as d } from '../../engine/program.ts';
import { definePuzzle } from '../../engine/puzzle.ts';
import { turns } from '../../engine/toolbox.ts';
import { buildProgram } from '../../engine/validate.ts';

/** Tier 3 fix puzzle: turns 60 degrees instead of the 120 outside corner of a triangle. */
export default definePuzzle({
  id: 'fixTriangleTurn',
  tier: 'tier-3',
  order: 11,
  kind: 'fix',
  intro: 'one-step',
  canvas: { width: 20, height: 14 },
  start: { x: 6, y: 10 },
  toolbox: [{ kind: 'forward', distances: [4, 6, 8] }, ...turns([60, 90, 120]), { kind: 'repeat' }],
  blockLimit: 6,
  solution: buildProgram([d.repeat(3, [d.forward(6), d.turnRight(120)])]),
  startingProgram: buildProgram([d.repeat(3, [d.forward(6), d.turnRight(60)])]),
});

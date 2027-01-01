import { draft as d } from '../../engine/program.ts';
import { definePuzzle } from '../../engine/puzzle.ts';
import { colors, turns } from '../../engine/toolbox.ts';
import { buildProgram } from '../../engine/validate.ts';

/** Tier 3 scrambled puzzle: turtle forward, turn, and color blocks in the wrong order. */
export default definePuzzle({
  id: 'orderTurtleFlag',
  tier: 'tier-3',
  order: 19,
  kind: 'order',
  canvas: { width: 18, height: 14 },
  start: { x: 6, y: 10, heading: 0 },
  toolbox: [{ kind: 'forward', distances: [2, 3, 5] }, ...turns([90]), ...colors('red')],
  blockLimit: 6,
  solution: buildProgram([d.forward(5), d.turnRight(90), d.color('red'), d.forward(3), d.turnRight(90), d.forward(2)]),
  startingProgram: buildProgram([
    d.color('red'),
    d.turnRight(90),
    d.forward(5),
    d.forward(2),
    d.turnRight(90),
    d.forward(3),
  ]),
});

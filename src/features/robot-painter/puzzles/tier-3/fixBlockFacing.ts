import { draft as d } from '../../engine/program.ts';
import { definePuzzle } from '../../engine/puzzle.ts';
import { pen, turns } from '../../engine/toolbox.ts';
import { buildProgram } from '../../engine/validate.ts';

const BOX_MAIN = [d.call('box'), d.penUp(), d.turnRight(90), d.forward(6), d.turnLeft(90), d.penDown(), d.call('box')];

/** Tier 3 fix puzzle: the `box` block ends facing the wrong way, so the second box rotates away. */
export default definePuzzle({
  id: 'fixBlockFacing',
  tier: 'tier-3',
  order: 13,
  kind: 'fix',
  canvas: { width: 20, height: 14 },
  start: { x: 8, y: 7 },
  toolbox: [{ kind: 'forward', distances: [3, 6] }, ...turns([90]), { kind: 'repeat' }, ...pen(), { kind: 'define' }],
  blockLimit: 18,
  solution: buildProgram(BOX_MAIN, [
    d.define('box', [d.repeat(3, [d.forward(3), d.turnRight(90)]), d.forward(3), d.turnRight(90)]),
  ]),
  startingProgram: buildProgram(BOX_MAIN, [
    d.define('box', [d.repeat(3, [d.forward(3), d.turnRight(90)]), d.forward(3), d.turnLeft(90)]),
  ]),
});

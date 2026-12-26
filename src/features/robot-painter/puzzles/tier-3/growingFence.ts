import { draft as d } from '../../engine/program.ts';
import { definePuzzle } from '../../engine/puzzle.ts';
import { pen, turns } from '../../engine/toolbox.ts';
import { buildProgram } from '../../engine/validate.ts';

/** Variable puzzle: draw five fence posts that grow taller by 2 each time. */
export default definePuzzle({
  id: 'growingFence',
  tier: 'tier-3',
  order: 18,
  kind: 'build',
  canvas: { width: 18, height: 14 },
  start: { x: 4, y: 12 },
  toolbox: [
    { kind: 'forward', distances: [1, 2, 3, 4] },
    { kind: 'forward-size' },
    { kind: 'set-size', values: [1, 2, 3, 4] },
    { kind: 'change-size', deltas: [1, 2, 3] },
    ...turns([90, 180]),
    ...pen(),
    { kind: 'repeat' },
  ],
  blockLimit: 12,
  solution: buildProgram([
    d.setSize(2),
    d.repeat(5, [
      d.forwardSize(),
      d.penUp(),
      d.turnRight(180),
      d.forwardSize(),
      d.turnLeft(90),
      d.forward(2),
      d.turnLeft(90),
      d.penDown(),
      d.changeSize(2),
    ]),
  ]),
});

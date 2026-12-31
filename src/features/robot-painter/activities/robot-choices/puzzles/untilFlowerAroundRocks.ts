import { defineChoicePuzzle } from '../../../engine/choices.ts';
import { draft as d } from '../../../engine/program.ts';
import { turns } from '../../../engine/toolbox.ts';
import { buildProgram } from '../../../engine/validate.ts';

/** Choice puzzle 11: combines `repeat until the flower` with `if rock ahead, otherwise forward`. */
export default defineChoicePuzzle({
  id: 'untilFlowerAroundRocks',
  order: 11,
  boards: [
    {
      id: 'turn-early',
      canvas: { width: 6, height: 5 },
      start: { x: 0, y: 1, heading: 90, penDown: true, color: 'blue' },
      rocks: [{ x: 2, y: 1 }],
      redTiles: [],
      finish: { x: 1, y: 4 },
    },
    {
      id: 'turn-late',
      canvas: { width: 6, height: 5 },
      start: { x: 0, y: 1, heading: 90, penDown: true, color: 'blue' },
      rocks: [{ x: 4, y: 1 }],
      redTiles: [],
      finish: { x: 3, y: 3 },
    },
  ],
  toolbox: [
    { kind: 'forward', distances: [1] },
    ...turns([90]),
    { kind: 'repeat-until', condition: 'at-flower' },
    { kind: 'if-else', condition: 'rock-ahead' },
  ],
  blockLimit: 5,
  solution: buildProgram([d.repeatUntil('at-flower', [d.ifElse('rock-ahead', [d.turnRight(90)], [d.forward(1)])])]),
});

import { defineChoicePuzzle } from '../../../engine/choices.ts';
import { draft as d } from '../../../engine/program.ts';
import { turns } from '../../../engine/toolbox.ts';
import { buildProgram } from '../../../engine/validate.ts';

/** Choice puzzle 8: introduces `if ... otherwise` — turn if a rock is ahead, otherwise go forward. */
export default defineChoicePuzzle({
  id: 'ifElseRock',
  order: 8,
  intro: 'if-else',
  boards: [
    {
      id: 'clear',
      canvas: { width: 4, height: 3 },
      start: { x: 0, y: 1, heading: 90, penDown: true, color: 'blue' },
      rocks: [],
      redTiles: [],
      finish: { x: 2, y: 1 },
    },
    {
      id: 'rock',
      canvas: { width: 4, height: 3 },
      start: { x: 0, y: 1, heading: 90, penDown: true, color: 'blue' },
      rocks: [{ x: 1, y: 1 }],
      redTiles: [],
      finish: { x: 0, y: 2 },
    },
  ],
  toolbox: [{ kind: 'forward', distances: [1, 2] }, ...turns([90]), { kind: 'if-else', condition: 'rock-ahead' }],
  blockLimit: 5,
  solution: buildProgram([d.ifElse('rock-ahead', [d.turnRight(90), d.forward(1)], [d.forward(2)])]),
});

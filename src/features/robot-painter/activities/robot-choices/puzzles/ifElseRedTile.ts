import { defineChoicePuzzle } from '../../../engine/choices.ts';
import { draft as d } from '../../../engine/program.ts';
import { turns } from '../../../engine/toolbox.ts';
import { buildProgram } from '../../../engine/validate.ts';

/** Choice puzzle 9: `if the tile is red, otherwise` branches into two directions. */
export default defineChoicePuzzle({
  id: 'ifElseRedTile',
  order: 9,
  boards: [
    {
      id: 'plain',
      canvas: { width: 4, height: 4 },
      start: { x: 1, y: 2, heading: 0, penDown: true, color: 'blue' },
      rocks: [],
      redTiles: [],
      finish: { x: 1, y: 0 },
    },
    {
      id: 'red',
      canvas: { width: 4, height: 4 },
      start: { x: 1, y: 2, heading: 0, penDown: true, color: 'blue' },
      rocks: [],
      redTiles: [{ x: 1, y: 2 }],
      finish: { x: 3, y: 2 },
    },
  ],
  toolbox: [{ kind: 'forward', distances: [2] }, ...turns([90]), { kind: 'if-else', condition: 'tile-red' }],
  blockLimit: 4,
  solution: buildProgram([d.ifElse('tile-red', [d.turnRight(90), d.forward(2)], [d.forward(2)])]),
});

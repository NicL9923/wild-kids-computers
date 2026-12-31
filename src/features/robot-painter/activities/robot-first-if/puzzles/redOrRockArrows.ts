import { defineChoicePuzzle } from '../../../engine/choices.ts';
import { draft as d } from '../../../engine/program.ts';
import { arrows } from '../../../engine/toolbox.ts';
import { buildProgram } from '../../../engine/validate.ts';

/** First-if puzzle 5: combine `if rock ahead` and `if tile is red` inside a repeat using arrows. */
export default defineChoicePuzzle({
  id: 'redOrRockArrows',
  order: 5,
  boards: [
    {
      id: 'rock',
      canvas: { width: 4, height: 4 },
      start: { x: 0, y: 2, heading: 90, penDown: true, color: 'blue' },
      rocks: [{ x: 2, y: 2 }],
      redTiles: [],
      finish: { x: 3, y: 1 },
    },
    {
      id: 'red',
      canvas: { width: 4, height: 4 },
      start: { x: 0, y: 2, heading: 90, penDown: true, color: 'blue' },
      rocks: [],
      redTiles: [{ x: 1, y: 2 }],
      finish: { x: 3, y: 3 },
    },
  ],
  toolbox: [
    ...arrows('up', 'down', 'right'),
    { kind: 'repeat' },
    { kind: 'if', condition: 'rock-ahead' },
    { kind: 'if', condition: 'tile-red' },
  ],
  blockLimit: 7,
  solution: buildProgram([
    d.repeat(3, [d.ifBlock('rock-ahead', [d.up()]), d.ifBlock('tile-red', [d.down()]), d.right()]),
  ]),
});

import { defineChoicePuzzle } from '../../../engine/choices.ts';
import { draft as d } from '../../../engine/program.ts';
import { arrows } from '../../../engine/toolbox.ts';
import { buildProgram } from '../../../engine/validate.ts';

/** First-if puzzle 4: combine repeat and `if rock ahead` with arrows only. */
export default defineChoicePuzzle({
  id: 'repeatAroundRock',
  order: 4,
  boards: [
    {
      id: 'clear',
      canvas: { width: 4, height: 3 },
      start: { x: 0, y: 2, heading: 90, penDown: true, color: 'blue' },
      rocks: [],
      redTiles: [],
      finish: { x: 4, y: 2 },
    },
    {
      id: 'rocks',
      canvas: { width: 4, height: 3 },
      start: { x: 0, y: 2, heading: 90, penDown: true, color: 'blue' },
      rocks: [
        { x: 2, y: 2 },
        { x: 4, y: 1 },
      ],
      redTiles: [],
      finish: { x: 4, y: 0 },
    },
  ],
  toolbox: [...arrows('up', 'right'), { kind: 'repeat' }, { kind: 'if', condition: 'rock-ahead' }],
  blockLimit: 5,
  solution: buildProgram([d.repeat(4, [d.ifBlock('rock-ahead', [d.up()]), d.right()])]),
});

import { defineChoicePuzzle } from '../../../engine/choices.ts';
import { draft as d } from '../../../engine/program.ts';
import { arrows } from '../../../engine/toolbox.ts';
import { buildProgram } from '../../../engine/validate.ts';

/** First-if puzzle 2: step down around a rock right ahead, then walk three right. */
export default defineChoicePuzzle({
  id: 'rockStepDown',
  order: 2,
  boards: [
    {
      id: 'clear',
      canvas: { width: 4, height: 3 },
      start: { x: 0, y: 1, heading: 90, penDown: true, color: 'blue' },
      rocks: [],
      redTiles: [],
      finish: { x: 3, y: 1 },
    },
    {
      id: 'rock',
      canvas: { width: 4, height: 3 },
      start: { x: 0, y: 1, heading: 90, penDown: true, color: 'blue' },
      rocks: [{ x: 1, y: 1 }],
      redTiles: [],
      finish: { x: 3, y: 2 },
    },
  ],
  toolbox: [...arrows('down', 'right'), { kind: 'if', condition: 'rock-ahead' }],
  blockLimit: 6,
  solution: buildProgram([d.ifBlock('rock-ahead', [d.down()]), d.right(), d.right(), d.right()]),
});

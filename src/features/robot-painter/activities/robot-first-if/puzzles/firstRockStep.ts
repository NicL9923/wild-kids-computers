import { defineChoicePuzzle } from '../../../engine/choices.ts';
import { draft as d } from '../../../engine/program.ts';
import { arrows } from '../../../engine/toolbox.ts';
import { buildProgram } from '../../../engine/validate.ts';

/** First-if puzzle 1: step up around a rock right ahead, using arrows only. */
export default defineChoicePuzzle({
  id: 'firstRockStep',
  order: 1,
  intro: 'if-rock',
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
      finish: { x: 2, y: 0 },
    },
  ],
  toolbox: [...arrows('up', 'right'), { kind: 'if', condition: 'rock-ahead' }],
  blockLimit: 5,
  solution: buildProgram([d.ifBlock('rock-ahead', [d.up()]), d.right(), d.right()]),
});

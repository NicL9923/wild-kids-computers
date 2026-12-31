import { defineChoicePuzzle } from '../../../engine/choices.ts';
import { draft as d } from '../../../engine/program.ts';
import { arrows } from '../../../engine/toolbox.ts';
import { buildProgram } from '../../../engine/validate.ts';

/** First-if puzzle 3: step up if standing on a red tile, then walk right. */
export default defineChoicePuzzle({
  id: 'firstRedTile',
  order: 3,
  intro: 'if-tile',
  boards: [
    {
      id: 'plain',
      canvas: { width: 4, height: 3 },
      start: { x: 1, y: 2, heading: 90, penDown: true, color: 'blue' },
      rocks: [],
      redTiles: [],
      finish: { x: 3, y: 2 },
    },
    {
      id: 'red',
      canvas: { width: 4, height: 3 },
      start: { x: 1, y: 2, heading: 90, penDown: true, color: 'blue' },
      rocks: [],
      redTiles: [{ x: 1, y: 2 }],
      finish: { x: 3, y: 1 },
    },
  ],
  toolbox: [...arrows('up', 'right'), { kind: 'if', condition: 'tile-red' }],
  blockLimit: 5,
  solution: buildProgram([d.ifBlock('tile-red', [d.up()]), d.right(), d.right()]),
});

import { defineChoicePuzzle } from '../../../engine/choices.ts';
import { draft as d } from '../../../engine/program.ts';
import { turns } from '../../../engine/toolbox.ts';
import { buildProgram } from '../../../engine/validate.ts';

/** Choice puzzle 4 (GR-A5): turn right when standing on a red tile. */
export default defineChoicePuzzle({
  id: 'redTileTurn',
  order: 4,
  intro: 'if-tile',
  boards: [
    {
      id: 'tile-near',
      canvas: { width: 5, height: 4 },
      start: { x: 0, y: 1, heading: 90, penDown: true, color: 'blue' },
      rocks: [],
      redTiles: [{ x: 1, y: 1 }],
      finish: { x: 1, y: 4 },
    },
    {
      id: 'tile-far',
      canvas: { width: 5, height: 4 },
      start: { x: 0, y: 1, heading: 90, penDown: true, color: 'blue' },
      rocks: [],
      redTiles: [{ x: 2, y: 1 }],
      finish: { x: 2, y: 3 },
    },
  ],
  toolbox: [
    { kind: 'forward', distances: [1, 2] },
    ...turns([90]),
    { kind: 'repeat' },
    { kind: 'if', condition: 'tile-red' },
  ],
  blockLimit: 6,
  solution: buildProgram([d.repeat(4, [d.ifBlock('tile-red', [d.turnRight(90)]), d.forward(1)])]),
});

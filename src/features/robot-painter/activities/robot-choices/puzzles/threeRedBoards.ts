import { defineChoicePuzzle } from '../../../engine/choices.ts';
import { draft as d } from '../../../engine/program.ts';
import { turns } from '../../../engine/toolbox.ts';
import { buildProgram } from '../../../engine/validate.ts';

/** Choice puzzle 5 (GR-A5): one short program solves three boards with red tiles in different spots. */
export default defineChoicePuzzle({
  id: 'threeRedBoards',
  order: 5,
  boards: [
    {
      id: 'board-1',
      canvas: { width: 5, height: 4 },
      start: { x: 0, y: 0, heading: 90, penDown: true, color: 'blue' },
      rocks: [],
      redTiles: [{ x: 1, y: 0 }],
      finish: { x: 1, y: 3 },
    },
    {
      id: 'board-2',
      canvas: { width: 5, height: 4 },
      start: { x: 0, y: 0, heading: 90, penDown: true, color: 'blue' },
      rocks: [],
      redTiles: [{ x: 2, y: 0 }],
      finish: { x: 2, y: 2 },
    },
    {
      id: 'board-3',
      canvas: { width: 5, height: 4 },
      start: { x: 0, y: 0, heading: 90, penDown: true, color: 'blue' },
      rocks: [],
      redTiles: [{ x: 3, y: 0 }],
      finish: { x: 3, y: 1 },
    },
  ],
  toolbox: [
    { kind: 'forward', distances: [1, 2] },
    ...turns([90]),
    { kind: 'repeat' },
    { kind: 'if', condition: 'tile-red' },
  ],
  blockLimit: 6,
  solution: buildProgram([d.repeat(4, [d.forward(1), d.ifBlock('tile-red', [d.turnRight(90)])])]),
});

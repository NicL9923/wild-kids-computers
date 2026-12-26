import { defineChoicePuzzle } from '../../../engine/choices.ts';
import { draft as d } from '../../../engine/program.ts';
import { turns } from '../../../engine/toolbox.ts';
import { buildProgram } from '../../../engine/validate.ts';

/** Choice puzzle 6: three boards with zero, one, or two red tile turns. */
export default defineChoicePuzzle({
  id: 'redOrClear',
  order: 6,
  boards: [
    {
      id: 'clear',
      canvas: { width: 5, height: 4 },
      start: { x: 0, y: 0, heading: 90, penDown: true, color: 'blue' },
      rocks: [],
      redTiles: [],
      finish: { x: 4, y: 0 },
    },
    {
      id: 'one-turn',
      canvas: { width: 5, height: 4 },
      start: { x: 0, y: 0, heading: 90, penDown: true, color: 'blue' },
      rocks: [],
      redTiles: [{ x: 2, y: 0 }],
      finish: { x: 2, y: 2 },
    },
    {
      id: 'two-turns',
      canvas: { width: 5, height: 4 },
      start: { x: 0, y: 0, heading: 90, penDown: true, color: 'blue' },
      rocks: [],
      redTiles: [
        { x: 1, y: 0 },
        { x: 1, y: 2 },
      ],
      finish: { x: 0, y: 2 },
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

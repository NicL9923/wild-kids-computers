import { defineChoicePuzzle } from '../../../engine/choices.ts';
import { draft as d } from '../../../engine/program.ts';
import { turns } from '../../../engine/toolbox.ts';
import { buildProgram } from '../../../engine/validate.ts';

/** Choice puzzle 7: combines both `if a rock is ahead` and `if the tile is red`. */
export default defineChoicePuzzle({
  id: 'rockAndRed',
  order: 7,
  boards: [
    {
      id: 'rock-turn-up',
      canvas: { width: 5, height: 5 },
      start: { x: 0, y: 2, heading: 90, penDown: true, color: 'blue' },
      rocks: [{ x: 2, y: 2 }],
      redTiles: [],
      finish: { x: 1, y: 0 },
    },
    {
      id: 'red-turn-down',
      canvas: { width: 5, height: 5 },
      start: { x: 0, y: 2, heading: 90, penDown: true, color: 'blue' },
      rocks: [],
      redTiles: [{ x: 1, y: 2 }],
      finish: { x: 1, y: 4 },
    },
  ],
  toolbox: [
    { kind: 'forward', distances: [1, 2] },
    ...turns([90]),
    { kind: 'repeat' },
    { kind: 'if', condition: 'rock-ahead' },
    { kind: 'if', condition: 'tile-red' },
  ],
  blockLimit: 8,
  solution: buildProgram([
    d.repeat(3, [d.ifBlock('rock-ahead', [d.turnLeft(90)]), d.ifBlock('tile-red', [d.turnRight(90)]), d.forward(1)]),
  ]),
});

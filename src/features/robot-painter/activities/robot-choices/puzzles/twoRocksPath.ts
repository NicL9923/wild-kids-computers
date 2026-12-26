import { defineChoicePuzzle } from '../../../engine/choices.ts';
import { draft as d } from '../../../engine/program.ts';
import { turns } from '../../../engine/toolbox.ts';
import { buildProgram } from '../../../engine/validate.ts';

/** Choice puzzle 3: two rocks turn the robot twice in different places on each board. */
export default defineChoicePuzzle({
  id: 'twoRocksPath',
  order: 3,
  boards: [
    {
      id: 'garden-a',
      canvas: { width: 5, height: 4 },
      start: { x: 0, y: 0, heading: 90, penDown: true, color: 'blue' },
      rocks: [
        { x: 2, y: 0 },
        { x: 1, y: 3 },
      ],
      redTiles: [],
      finish: { x: 0, y: 2 },
    },
    {
      id: 'garden-b',
      canvas: { width: 5, height: 4 },
      start: { x: 0, y: 0, heading: 90, penDown: true, color: 'blue' },
      rocks: [
        { x: 3, y: 0 },
        { x: 2, y: 2 },
      ],
      redTiles: [],
      finish: { x: 1, y: 1 },
    },
  ],
  toolbox: [
    { kind: 'forward', distances: [1, 2] },
    ...turns([90]),
    { kind: 'repeat' },
    { kind: 'if', condition: 'rock-ahead' },
  ],
  blockLimit: 6,
  solution: buildProgram([d.repeat(4, [d.ifBlock('rock-ahead', [d.turnRight(90)]), d.forward(1)])]),
});

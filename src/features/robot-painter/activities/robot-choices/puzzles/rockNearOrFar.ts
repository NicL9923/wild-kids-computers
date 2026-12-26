import { defineChoicePuzzle } from '../../../engine/choices.ts';
import { draft as d } from '../../../engine/program.ts';
import { turns } from '../../../engine/toolbox.ts';
import { buildProgram } from '../../../engine/validate.ts';

/** Choice puzzle 2: the rock sits at a different distance in each garden. */
export default defineChoicePuzzle({
  id: 'rockNearOrFar',
  order: 2,
  boards: [
    {
      id: 'near',
      canvas: { width: 5, height: 4 },
      start: { x: 0, y: 1, heading: 90, penDown: true, color: 'blue' },
      rocks: [{ x: 2, y: 1 }],
      redTiles: [],
      finish: { x: 1, y: 4 },
    },
    {
      id: 'far',
      canvas: { width: 5, height: 4 },
      start: { x: 0, y: 1, heading: 90, penDown: true, color: 'blue' },
      rocks: [{ x: 3, y: 1 }],
      redTiles: [],
      finish: { x: 2, y: 3 },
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

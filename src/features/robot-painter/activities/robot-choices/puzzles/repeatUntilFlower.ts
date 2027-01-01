import { defineChoicePuzzle } from '../../../engine/choices.ts';
import { draft as d } from '../../../engine/program.ts';
import { buildProgram } from '../../../engine/validate.ts';

/** Choice puzzle 10: introduces `repeat until the flower` across boards of different lengths. */
export default defineChoicePuzzle({
  id: 'repeatUntilFlower',
  order: 10,
  intro: 'repeat-until',
  boards: [
    {
      id: 'short',
      canvas: { width: 5, height: 4 },
      start: { x: 0, y: 2, heading: 90, penDown: true, color: 'blue' },
      rocks: [],
      redTiles: [],
      finish: { x: 2, y: 2 },
    },
    {
      id: 'medium',
      canvas: { width: 5, height: 4 },
      start: { x: 0, y: 2, heading: 90, penDown: true, color: 'blue' },
      rocks: [],
      redTiles: [],
      finish: { x: 3, y: 2 },
    },
    {
      id: 'long',
      canvas: { width: 5, height: 4 },
      start: { x: 0, y: 2, heading: 90, penDown: true, color: 'blue' },
      rocks: [],
      redTiles: [],
      finish: { x: 5, y: 2 },
    },
  ],
  toolbox: [
    { kind: 'forward', distances: [1] },
    { kind: 'repeat-until', condition: 'at-flower' },
  ],
  blockLimit: 3,
  solution: buildProgram([d.repeatUntil('at-flower', [d.forward(1)])]),
});

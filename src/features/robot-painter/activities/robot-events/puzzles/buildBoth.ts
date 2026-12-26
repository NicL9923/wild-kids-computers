import { defineEventPuzzle } from '../../../engine/events.ts';
import { draft as d } from '../../../engine/program.ts';

/** Round 5: both triggers start empty. Robot draws the first corner, second finishes the arch. */
export default defineEventPuzzle({
  id: 'buildBoth',
  order: 5,
  canvas: { width: 6, height: 4 },
  start: { x: 1, y: 3 },
  slotLimit: 3,
  fireOrder: ['robot', 'second'],
  solution: {
    robot: [d.up(), d.right()],
    second: [d.right(), d.down()],
  },
  starting: {
    robot: [],
    second: [],
  },
});

import { defineEventPuzzle } from '../../../engine/events.ts';
import { draft as d } from '../../../engine/program.ts';

/** Round 4: both triggers start empty. Robot goes up, second goes right and down. */
export default defineEventPuzzle({
  id: 'upAndAcross',
  order: 4,
  canvas: { width: 6, height: 4 },
  start: { x: 1, y: 3 },
  slotLimit: 3,
  fireOrder: ['robot', 'second'],
  solution: {
    robot: [d.up(), d.up()],
    second: [d.right(), d.down()],
  },
  starting: {
    robot: [],
    second: [],
  },
});

import { defineEventPuzzle } from '../../../engine/events.ts';
import { draft as d } from '../../../engine/program.ts';

/** Round 1: the robot trigger is pre-filled (right). The child adds up to the second trigger and fires both. */
export default defineEventPuzzle({
  id: 'tapAndBloom',
  order: 1,
  canvas: { width: 5, height: 4 },
  start: { x: 1, y: 2 },
  slotLimit: 3,
  fireOrder: ['robot', 'second'],
  solution: {
    robot: [d.right()],
    second: [d.up()],
  },
  starting: {
    robot: [d.right()],
    second: [],
  },
});

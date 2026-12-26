import { defineEventPuzzle } from '../../../engine/events.ts';
import { draft as d } from '../../../engine/program.ts';

/** Round 3: the robot trigger is filled (up). The child fills two arrows on the second trigger (right, right). */
export default defineEventPuzzle({
  id: 'cornerTurn',
  order: 3,
  canvas: { width: 6, height: 4 },
  start: { x: 1, y: 3 },
  slotLimit: 3,
  fireOrder: ['robot', 'second'],
  solution: {
    robot: [d.up()],
    second: [d.right(), d.right()],
  },
  starting: {
    robot: [d.up()],
    second: [],
  },
});

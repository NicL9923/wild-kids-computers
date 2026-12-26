import { defineEventPuzzle } from '../../../engine/events.ts';
import { draft as d } from '../../../engine/program.ts';

/** Round 2: the robot trigger is filled (right, right). The child fills the second trigger (down). */
export default defineEventPuzzle({
  id: 'twoSteps',
  order: 2,
  canvas: { width: 6, height: 4 },
  start: { x: 1, y: 1 },
  slotLimit: 3,
  fireOrder: ['robot', 'second'],
  solution: {
    robot: [d.right(), d.right()],
    second: [d.down()],
  },
  starting: {
    robot: [d.right(), d.right()],
    second: [],
  },
});

import { defineEventPuzzle } from '../../../engine/events.ts';
import { draft as d } from '../../../engine/program.ts';

/** Round 6: event changes the pen color first (Space/flower), then robot draws two steps in red. */
export default defineEventPuzzle({
  id: 'spaceColor',
  order: 6,
  canvas: { width: 6, height: 4 },
  start: { x: 1, y: 2 },
  slotLimit: 3,
  allowColor: true,
  fireOrder: ['second', 'robot'],
  solution: {
    second: [d.color('red')],
    robot: [d.right(), d.right()],
  },
  starting: {
    second: [d.color('red')],
    robot: [],
  },
});

import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import type { EventLoopPuzzle } from '../../engine/events.ts';
import { emptyRobotWork, robotWorkSchema, type RobotWork } from '../../savedWork.ts';
import { generateLevel, steps } from './level.ts';
import { strings } from './strings.ts';

/** Older-band event-driven coding: two triggers holding loops, turns, colors, and `if` blocks. */
export default defineActivity<EventLoopPuzzle, RobotWork, EventLoopPuzzle>({
  id: 'robot-event-loops',
  area: 'robot-painter',
  order: 1220,
  bands: ['band-9-12'],
  follows: ['robot-events', 'robot-patterns'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'lightning' },
  kind: 'sequence',
  inputs: ['click', 'drag', 'keyboard'],
  oneButtonPlay: false,
  steps,
  stepsDirectory: './puzzles',
  loadStepPicture: () => import('./EventLoopStepPicture.tsx'),
  generateLevel,
  instruction: strings.instruction,
  state: { schema: robotWorkSchema, defaults: emptyRobotWork },
  load: () => import('./RobotEventLoopsActivity.tsx'),
});

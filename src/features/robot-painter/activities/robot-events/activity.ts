import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import type { EventPuzzle } from '../../engine/events.ts';
import { emptyRobotWork, robotWorkSchema, type RobotWork } from '../../savedWork.ts';
import { generateLevel, steps } from './level.ts';
import { strings } from './strings.ts';

/** Event-driven robot painter activity: press/tap the robot, the flower, or Space to run blocks. */
export default defineActivity<EventPuzzle, RobotWork, EventPuzzle>({
  id: 'robot-events',
  area: 'robot-painter',
  order: 40,
  bands: ['band-3-5', 'band-6-8'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'robot-painter/events' },
  kind: 'sequence',
  inputs: ['click', 'keyboard'],
  // At band-6-8 the activity listens for Space to trigger robot events.
  oneButtonPlay: false,
  steps,
  stepsDirectory: './puzzles',
  loadStepPicture: () => import('./EventStepPicture.tsx'),
  generateLevel,
  instruction: strings.instruction,
  state: { schema: robotWorkSchema, defaults: emptyRobotWork },
  load: () => import('./RobotEventsActivity.tsx'),
});

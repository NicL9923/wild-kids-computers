import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import type { ChoicePuzzle } from '../../engine/choices.ts';
import { emptyRobotWork, robotWorkSchema, type RobotWork } from '../../savedWork.ts';
import { generateLevel, steps } from './level.ts';
import { strings } from './strings.ts';

/** Simpler arrow-based `if` puzzles for ages 6 to 8, before turtle angles. */
export default defineActivity<ChoicePuzzle, RobotWork, ChoicePuzzle>({
  id: 'robot-first-if',
  area: 'robot-painter',
  order: 1210,
  bands: ['band-6-8'],
  follows: ['robot-patterns'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'traffic-light' },
  kind: 'sequence',
  inputs: ['click', 'drag', 'keyboard'],
  steps,
  stepsDirectory: './puzzles',
  loadStepPicture: () => import('../robot-choices/ChoiceStepPicture.tsx'),
  generateLevel,
  instruction: strings.instruction,
  state: { schema: robotWorkSchema, defaults: emptyRobotWork },
  load: () => import('./RobotFirstIfActivity.tsx'),
});

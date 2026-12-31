import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import type { ChoicePuzzle } from '../../engine/choices.ts';
import { emptyRobotWork, robotWorkSchema, type RobotWork } from '../../savedWork.ts';
import { generateLevel, steps } from './level.ts';
import { strings } from './strings.ts';

/** Conditional robot painter activity: one program with `if` runs on multiple boards side by side. */
export default defineActivity<ChoicePuzzle, RobotWork, ChoicePuzzle>({
  id: 'robot-choices',
  area: 'robot-painter',
  order: 50,
  bands: ['band-9-12'],
  follows: ['robot-first-if', 'robot-inventor'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'robot-painter/choices' },
  kind: 'sequence',
  inputs: ['click', 'drag', 'keyboard'],
  steps,
  stepsDirectory: './puzzles',
  loadStepPicture: () => import('./ChoiceStepPicture.tsx'),
  generateLevel,
  instruction: strings.instruction,
  state: { schema: robotWorkSchema, defaults: emptyRobotWork },
  load: () => import('./RobotChoicesActivity.tsx'),
});

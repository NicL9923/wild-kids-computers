import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import type { Puzzle } from '../../engine/puzzle.ts';
import { emptyRobotWork, robotWorkSchema, type RobotWork } from '../../savedWork.ts';
import { generateLevel } from './level.ts';
import { strings } from './strings.ts';

/** Generated robot painter rounds: fresh arrow plans (3-5) and repeat pictures (6-8). */
export default defineActivity<Puzzle, RobotWork>({
  id: 'robot-new-pictures',
  area: 'robot-painter',
  order: 60,
  bands: ['band-3-5', 'band-6-8'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'robot-painter/new-pictures' },
  kind: 'rounds',
  difficulty: { 'band-3-5': { min: 1, max: 10 }, 'band-6-8': { min: 1, max: 10 } },
  roundsPerSession: 5,
  inputs: ['click', 'drag', 'keyboard'],
  generateLevel,
  instruction: strings.instruction,
  state: { schema: robotWorkSchema, defaults: emptyRobotWork },
  load: () => import('./RobotNewPicturesActivity.tsx'),
});

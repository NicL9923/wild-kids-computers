import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import type { Puzzle } from '../../engine/puzzle.ts';
import { emptyRobotWork, robotWorkSchema, type RobotWork } from '../../savedWork.ts';
import { generateLevel } from './level.ts';
import { strings } from './strings.ts';

/** Generated robot painter rounds: arrow plans (3-5), repeats (6-8), and turns/nested loops/size (9-12). */
export default defineActivity<Puzzle, RobotWork>({
  id: 'robot-new-pictures',
  area: 'robot-painter',
  order: 60,
  bands: ['band-3-5', 'band-6-8', 'band-9-12'],
  scales: 'per-band',
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'robot-painter/new-pictures' },
  kind: 'rounds',
  difficulty: {
    'band-3-5': { min: 1, max: 5 },
    'band-6-8': { min: 1, max: 6 },
    'band-9-12': { min: 1, max: 8, past: 10 },
  },
  roundsPerSession: 5,
  inputs: ['click', 'drag', 'keyboard'],
  generateLevel,
  questionKey(level) {
    const start = level.world.start;
    return JSON.stringify({
      tier: level.tier,
      blockLimit: level.blockLimit,
      target: level.target.map((segment) => [
        segment.from.x - start.x,
        segment.from.y - start.y,
        segment.to.x - start.x,
        segment.to.y - start.y,
        segment.color,
      ]),
    });
  },
  instruction: strings.instruction,
  state: { schema: robotWorkSchema, defaults: emptyRobotWork },
  load: () => import('./RobotNewPicturesActivity.tsx'),
});

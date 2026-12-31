import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { coordKey, generateLevel, MAX_AXES_DIFFICULTY, type AxesLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<AxesLevel>({
  id: 'points-on-axes',
  area: 'early-learning',
  group: 'shapes-and-body',
  order: 1050,
  bands: ['band-9-12'],
  follows: ['find-the-spot', 'number-line'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'sailboat' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-9-12': { min: 1, max: 6, past: MAX_AXES_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) =>
    `${level.mode} ${String(level.minCoord)}..${String(level.maxCoord)} ${coordKey(level.target)}`,
  review: true,
  instruction: strings.placeInstruction,
  load: () => import('./PointsOnAxesActivity.tsx'),
});

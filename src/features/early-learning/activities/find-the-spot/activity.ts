import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, spotKey, type FindTheSpotLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<FindTheSpotLevel>({
  id: 'find-the-spot',
  area: 'early-learning',
  group: 'shapes-and-body',
  order: 345,
  bands: ['band-9-12'],
  follows: ['mirror-symmetry'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/find-the-spot' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-9-12': { min: 1, max: MAX_DIFFICULTY },
  },
  roundsPerSession: 3,
  generateLevel,
  questionKey: (level) => `${level.mode} ${String(level.size)} ${level.name} ${spotKey(level.targetSpot)}`,
  instruction: strings.paintInstruction,
  load: () => import('./FindTheSpotActivity.tsx'),
});

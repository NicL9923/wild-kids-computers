import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, type WhereIsItLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<WhereIsItLevel>({
  id: 'where-is-it',
  area: 'early-learning',
  group: 'shapes-and-body',
  order: 1610,
  bands: ['band-3-5', 'band-6-8'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'rabbit' },
  kind: 'rounds',
  inputs: ['click', 'drag', 'keyboard'],
  difficulty: {
    'band-3-5': { min: 1, max: 4 },
    'band-6-8': { min: 2, max: MAX_DIFFICULTY },
  },
  roundsPerSession: 5,
  generateLevel,
  questionKey: (level) => `${level.prep}-${level.place}`,
  instruction: strings.instruction,
  load: () => import('./WhereIsItActivity.tsx'),
});

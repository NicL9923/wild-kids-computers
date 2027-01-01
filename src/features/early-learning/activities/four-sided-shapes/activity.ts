import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, MAX_PAST_DIFFICULTY, type FourSidedShapesLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<FourSidedShapesLevel>({
  id: 'four-sided-shapes',
  area: 'early-learning',
  group: 'shapes-and-body',
  order: 1705,
  bands: ['band-6-8', 'band-9-12'],
  follows: ['shape-sorter'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'kite' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 4 },
    'band-9-12': { min: 3, max: MAX_DIFFICULTY, past: MAX_PAST_DIFFICULTY },
  },
  roundsPerSession: 3,
  generateLevel,
  questionKey: (level) => `${level.rule}:${level.matchingIds.toSorted().join(',')}`,
  instruction: strings.instruction,
  load: () => import('./FourSidedShapesActivity.tsx'),
});

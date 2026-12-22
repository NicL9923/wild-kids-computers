import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_SUM_DIFFICULTY, type SumLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<SumLevel>({
  id: 'big-sums',
  area: 'early-learning',
  order: 245,
  bands: ['band-9-12'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'mountain' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: { 'band-9-12': { min: 1, max: MAX_SUM_DIFFICULTY } },
  roundsPerSession: 4,
  generateLevel,
  questionKey: ({ operation, top, bottom }) => `${operation} ${String(top)} ${String(bottom)}`,
  spoken: [strings.add, strings.and, strings.take, strings.awayFrom, strings.startOnes],
  load: () => import('./BigSumsActivity.tsx'),
});

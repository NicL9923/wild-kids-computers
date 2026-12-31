import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_SUM_DIFFICULTY, type SumLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<SumLevel>({
  id: 'big-sums',
  area: 'early-learning',
  group: 'numbers',
  order: 245,
  bands: ['band-6-8', 'band-9-12'],
  follows: ['add-and-subtract', 'tens-and-ones'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'mountain' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 4 },
    'band-9-12': { min: 3, max: 6, past: MAX_SUM_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: ({ operation, top, bottom }) => `${operation} ${String(top)} ${String(bottom)}`,
  instruction: strings.add,
  load: () => import('./BigSumsActivity.tsx'),
});

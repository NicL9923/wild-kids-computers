import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type CountChartLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<CountChartLevel>({
  id: 'count-it-and-chart-it',
  area: 'toy-desktop',
  order: 220,
  bands: ['band-6-8', 'band-9-12'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/count-it-and-chart-it' },
  kind: 'rounds',
  scales: 'per-band',
  inputs: ['click', 'keyboard', 'text-entry'],
  difficulty: {
    'band-6-8': { min: 1, max: 4 },
    'band-9-12': { min: 1, max: 4 },
  },
  roundsPerSession: 3,
  generateLevel,
  questionKey: (level) => `${level.mode}-${level.theme}-${level.categories.map((c) => `${c.id}:${c.count}`).join(',')}`,
  instruction: strings.instruction,
  load: () => import('./CountItAndChartItActivity.tsx'),
});

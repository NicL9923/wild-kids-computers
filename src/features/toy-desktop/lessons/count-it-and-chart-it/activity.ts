import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type CountChartLevel } from './level.ts';
import { strings } from './strings.ts';

function levelKey(level: CountChartLevel): string {
  switch (level.mode) {
    case 'meadow':
    case 'table':
      return `${level.mode}-${String(level.difficulty)}-${level.theme}-${level.question}-${level.categories.map((c) => `${c.id}:${String(c.count)}`).join(',')}`;
    case 'weather-week':
      return `weather-week-${level.question}-${level.days.map((d) => d.weather).join(',')}`;
    case 'scaled-bars':
      return `scaled-bars-${String(level.scale)}-${level.theme}-${level.categories.map((c) => `${c.id}:${String(c.count)}`).join(',')}`;
    case 'weather-months':
      return `weather-months-${String(level.scale)}-${level.months.map((m) => `${m.month}:${String(m.count)}`).join(',')}`;
    case 'investigate':
      return `investigate-${level.scenarioId}`;
    default:
      return level satisfies never;
  }
}

export default defineActivity<CountChartLevel>({
  id: 'count-it-and-chart-it',
  area: 'toy-desktop',
  order: 220,
  bands: ['band-6-8', 'band-9-12'],
  scales: 'per-band',
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/count-it-and-chart-it' },
  kind: 'rounds',
  scales: 'per-band',
  inputs: ['click', 'keyboard', 'text-entry'],
  difficulty: {
    'band-6-8': { min: 1, max: 6 },
    'band-9-12': { min: 1, max: 7, past: 8 },
  },
  roundsPerSession: 3,
  generateLevel,
  questionKey: levelKey,
  instruction: strings.instruction,
  load: () => import('./CountItAndChartItActivity.tsx'),
});

import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_TIMES_DIFFICULTY, type TimesLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<TimesLevel>({
  id: 'times-tables',
  area: 'early-learning',
  group: 'numbers',
  order: 270,
  bands: ['band-6-8', 'band-9-12'],
  follows: ['add-and-subtract', 'skip-counting'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'chocolate' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 5 },
    'band-9-12': { min: 3, max: 9, past: MAX_TIMES_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => `${level.ask} ${String(level.rows)}x${String(level.columns)}`,
  review: true,
  instruction: strings.instruction,
  load: () => import('./TimesTablesActivity.tsx'),
});

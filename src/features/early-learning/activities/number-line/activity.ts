import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_LINE_DIFFICULTY, type LineLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<LineLevel>({
  id: 'number-line',
  area: 'early-learning',
  group: 'numbers',
  order: 230,
  bands: ['band-6-8', 'band-9-12'],
  follows: ['count-the-flowers'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/number-line' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 6 },
    'band-9-12': { min: 4, max: 9, past: MAX_LINE_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) =>
    `${level.mode} ${level.thermometer ? 'therm' : 'line'} ${String(level.step)} from ${String(level.marks[0]?.value)} find ${String(level.answer)}`,
  review: true,
  instruction: strings.missing,
  load: () => import('./NumberLineActivity.tsx'),
});

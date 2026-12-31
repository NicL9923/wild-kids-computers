import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, lineFractionKey, MAX_DIFFICULTY, type FractionLineLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<FractionLineLevel>({
  id: 'fractions-on-the-line',
  area: 'early-learning',
  group: 'numbers',
  order: 281,
  bands: ['band-6-8', 'band-9-12'],
  follows: ['fractions', 'number-line'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/fractions-on-the-line' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 3 },
    'band-9-12': { min: 3, max: 9, past: MAX_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) =>
    level.jump !== undefined
      ? `${level.mode} ${level.jump.operation} ${lineFractionKey(level.jump.start)} ${lineFractionKey(level.jump.delta)}`
      : `${level.mode} ${String(level.maxWhole)} ${lineFractionKey(level.answer)}`,
  review: true,
  instruction: strings.findMark,
  load: () => import('./FractionsOnTheLineActivity.tsx'),
});

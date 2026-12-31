import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DECIMAL_DIFFICULTY, type DecimalLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<DecimalLevel>({
  id: 'decimals-on-the-line',
  area: 'early-learning',
  group: 'numbers',
  order: 284,
  bands: ['band-9-12'],
  follows: ['fractions-on-the-line', 'tens-and-ones'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'snail' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: { 'band-9-12': { min: 1, max: 6, past: MAX_DECIMAL_DIFFICULTY } },
  roundsPerSession: 4,
  generateLevel,
  questionKey: ({ mode, places, answer, compare }) =>
    compare !== undefined
      ? `compare ${compare.items.map((i) => `${String(i.hundredths)}:${String(i.places)}`).join(',')}`
      : `${mode} ${String(places)} ${String(answer)}`,
  review: true,
  instruction: strings.atArrow,
  load: () => import('./DecimalsOnTheLineActivity.tsx'),
});

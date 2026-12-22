import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DECIMAL_DIFFICULTY, type DecimalLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<DecimalLevel>({
  id: 'decimals-on-the-line',
  area: 'early-learning',
  order: 284,
  bands: ['band-9-12'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'snail' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: { 'band-9-12': { min: 1, max: MAX_DECIMAL_DIFFICULTY } },
  roundsPerSession: 4,
  generateLevel,
  questionKey: ({ mode, answer }) => `${mode} ${String(answer)}`,
  review: true,
  spoken: [strings.atArrow, strings.clickMark],
  load: () => import('./DecimalsOnTheLineActivity.tsx'),
});

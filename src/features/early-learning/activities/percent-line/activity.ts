import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_PERCENT_DIFFICULTY, type PercentLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<PercentLevel>({
  id: 'percent-line',
  area: 'early-learning',
  group: 'numbers',
  order: 1070,
  bands: ['band-9-12'],
  follows: ['fractions-on-the-line', 'decimals-on-the-line'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'pie' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-9-12': { min: 1, max: 5, past: MAX_PERCENT_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => `${level.mode} ${String(level.percent)}% of ${String(level.whole)}`,
  review: true,
  instruction: strings.partInstruction,
  load: () => import('./PercentLineActivity.tsx'),
});

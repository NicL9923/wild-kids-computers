import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, type CountToTwentyLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<CountToTwentyLevel>({
  id: 'count-to-twenty',
  area: 'early-learning',
  group: 'numbers',
  order: 1620,
  bands: ['band-3-5', 'band-6-8'],
  follows: ['count-the-flowers'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'abacus' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-3-5': { min: 1, max: 5 },
    'band-6-8': { min: 3, max: MAX_DIFFICULTY },
  },
  roundsPerSession: 5,
  generateLevel,
  questionKey: (level) => `${level.direction}-${String(level.answer)}`,
  review: true,
  instruction: strings.instruction,
  load: () => import('./CountToTwentyActivity.tsx'),
});

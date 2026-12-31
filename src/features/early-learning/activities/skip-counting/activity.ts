import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_SKIP_DIFFICULTY, type SkipLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<SkipLevel>({
  id: 'skip-counting',
  area: 'early-learning',
  group: 'numbers',
  order: 260,
  bands: ['band-6-8', 'band-9-12'],
  follows: ['count-the-flowers'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'frog' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 5 },
    'band-9-12': { min: 4, max: MAX_SKIP_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) =>
    `by ${String(level.step)} from ${String(level.numbers[0])} blank ${String(level.blank)} of ${String(level.numbers.length)}`,
  review: true,
  instruction: strings.whatNext,
  load: () => import('./SkipCountingActivity.tsx'),
});

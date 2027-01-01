import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, MAX_PAST_DIFFICULTY, type WaysToMakeTenLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<WaysToMakeTenLevel>({
  id: 'ways-to-make-ten',
  area: 'early-learning',
  group: 'numbers',
  order: 1700,
  bands: ['band-6-8', 'band-9-12'],
  follows: ['make-ten'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'clover' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 4 },
    'band-9-12': { min: 3, max: MAX_DIFFICULTY, past: MAX_PAST_DIFFICULTY },
  },
  roundsPerSession: 3,
  generateLevel,
  questionKey: (level) => `${String(level.target)}:${String(level.cards[0] ?? 0)}-${String(level.cards.at(-1) ?? 0)}`,
  instruction: strings.instruction,
  load: () => import('./WaysToMakeTenActivity.tsx'),
});

import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_RATIO_DIFFICULTY, type RatioLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<RatioLevel>({
  id: 'recipe-ratios',
  area: 'early-learning',
  group: 'numbers',
  order: 1060,
  bands: ['band-9-12'],
  follows: ['times-tables', 'same-amount'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'pancakes' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-9-12': { min: 1, max: 5, past: MAX_RATIO_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => `${level.recipeId} ${String(level.baseA)}:${String(level.baseB)} -> ${String(level.targetA)}`,
  review: true,
  instruction: strings.instruction,
  load: () => import('./RecipeRatiosActivity.tsx'),
});

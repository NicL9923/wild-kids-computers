import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, MAX_PAST_DIFFICULTY, type FoodChainLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<FoodChainLevel>({
  id: 'meadow-food-chain',
  area: 'early-learning',
  group: 'our-world',
  order: 1640,
  bands: ['band-6-8', 'band-9-12'],
  follows: ['animal-homes'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'owl' },
  kind: 'rounds',
  inputs: ['click', 'drag', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 4 },
    'band-9-12': { min: 3, max: MAX_DIFFICULTY, past: MAX_PAST_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => `${level.chainId}-${String(level.removedIndex)}`,
  instruction: strings.instruction,
  load: () => import('./MeadowFoodChainActivity.tsx'),
});

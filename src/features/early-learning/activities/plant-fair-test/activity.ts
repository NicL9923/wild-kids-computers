import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, MAX_PAST_DIFFICULTY, type PlantFairTestLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<PlantFairTestLevel>({
  id: 'plant-fair-test',
  area: 'early-learning',
  group: 'our-world',
  order: 1650,
  bands: ['band-6-8', 'band-9-12'],
  follows: ['life-cycles'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'potted-plant' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 4 },
    'band-9-12': { min: 3, max: MAX_DIFFICULTY, past: MAX_PAST_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => `${level.mode}-${level.scenarioId}`,
  instruction: strings.instruction,
  load: () => import('./PlantFairTestActivity.tsx'),
});

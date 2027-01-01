import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, MAX_PAST_DIFFICULTY, type FindTheSlipSumLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<FindTheSlipSumLevel>({
  id: 'find-the-slip-sum',
  area: 'early-learning',
  group: 'numbers',
  order: 1710,
  bands: ['band-6-8', 'band-9-12'],
  follows: ['add-and-subtract'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'light-bulb' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 4 },
    'band-9-12': { min: 3, max: MAX_DIFFICULTY, past: MAX_PAST_DIFFICULTY },
  },
  roundsPerSession: 3,
  generateLevel,
  questionKey: (level) => `${level.heading}:${level.puzzle.slipStepId}`,
  instruction: strings.instruction,
  load: () => import('./FindTheSlipSumActivity.tsx'),
});

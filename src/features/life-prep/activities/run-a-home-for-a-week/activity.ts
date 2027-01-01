import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type HomeWeekLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<HomeWeekLevel>({
  id: 'run-a-home-for-a-week',
  area: 'life-prep',
  order: 1570,
  bands: ['band-13-17'],
  follows: ['a-month-of-money'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'shopping-cart' },
  kind: 'rounds',
  inputs: ['click'],
  difficulty: { 'band-13-17': { min: 1, max: 4, past: 5 } },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => `${level.mode}-${level.shelfItem ?? level.repair?.id ?? 'base'}-${String(level.budgetCents)}`,
  instruction: strings.instruction,
  load: () => import('./RunAHomeForAWeekActivity.tsx'),
});

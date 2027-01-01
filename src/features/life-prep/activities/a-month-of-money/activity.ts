import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type MonthMoneyLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<MonthMoneyLevel>({
  id: 'a-month-of-money',
  area: 'life-prep',
  order: 1510,
  bands: ['band-13-17'],
  follows: ['read-a-paycheck'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { art: 'life-prep/month-of-money' },
  kind: 'rounds',
  inputs: ['click'],
  difficulty: { 'band-13-17': { min: 1, max: 4, past: 5 } },
  roundsPerSession: 3,
  generateLevel,
  questionKey: (level) => `${String(level.difficulty)}-${level.surprise?.kind ?? 'none'}-${String(level.incomeCents)}`,
  instruction: strings.instruction,
  load: () => import('./AMonthOfMoneyActivity.tsx'),
});

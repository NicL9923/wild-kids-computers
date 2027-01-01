import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type RentLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<RentLevel>({
  id: 'rent-a-place',
  area: 'life-prep',
  order: 1560,
  bands: ['band-13-17'],
  follows: ['a-month-of-money'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'key' },
  kind: 'rounds',
  inputs: ['click'],
  difficulty: { 'band-13-17': { min: 1, max: 4, past: 5 } },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => `${level.mode}-${level.riskyClause}-${String(level.monthlyRentCents)}`,
  instruction: strings.instruction,
  load: () => import('./RentAPlaceActivity.tsx'),
});

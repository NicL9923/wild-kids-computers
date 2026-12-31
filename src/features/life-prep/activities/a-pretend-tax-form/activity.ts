import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type TaxFormLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<TaxFormLevel>({
  id: 'a-pretend-tax-form',
  area: 'life-prep',
  order: 1530,
  bands: ['band-13-17'],
  follows: ['read-a-paycheck'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { art: 'life-prep/tax-form' },
  kind: 'rounds',
  inputs: ['click'],
  difficulty: { 'band-13-17': { min: 1, max: 4, past: 5 } },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) =>
    `${String(level.difficulty)}-${level.taxReturn.outcome}-${String(level.taxReturn.grossWagesCents)}`,
  instruction: strings.instruction,
  load: () => import('./APretendTaxFormActivity.tsx'),
});

import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type PaycheckLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<PaycheckLevel>({
  id: 'read-a-paycheck',
  area: 'life-prep',
  order: 1500,
  bands: ['band-13-17'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { art: 'life-prep/paycheck' },
  kind: 'rounds',
  inputs: ['click'],
  difficulty: { 'band-13-17': { min: 1, max: 4, past: 5 } },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => `${level.ask}-${level.slipLine ?? 'num'}-${String(level.actual.grossPayCents)}`,
  instruction: strings.instruction,
  load: () => import('./ReadAPaycheckActivity.tsx'),
});

import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type OffersLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<OffersLevel>({
  id: 'compare-two-offers',
  area: 'life-prep',
  order: 1550,
  bands: ['band-13-17'],
  follows: ['read-a-paycheck'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { art: 'life-prep/compare-offers' },
  kind: 'rounds',
  inputs: ['click'],
  difficulty: { 'band-13-17': { min: 1, max: 4, past: 5 } },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => `${level.ask}-${level.offerA.employer.id}-${String(level.offerA.hourlyRateCents)}`,
  instruction: strings.instruction,
  load: () => import('./CompareTwoOffersActivity.tsx'),
});

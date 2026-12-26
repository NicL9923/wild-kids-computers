import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, type DaysAndMonthsLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<DaysAndMonthsLevel>({
  id: 'days-and-months',
  area: 'early-learning',
  group: 'our-world',
  order: 510,
  bands: ['band-6-8'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'calendar' },
  kind: 'rounds',
  inputs: ['click', 'drag', 'keyboard'],
  difficulty: { 'band-6-8': { min: 1, max: MAX_DIFFICULTY } },
  roundsPerSession: 5,
  generateLevel,
  questionKey: (level) =>
    level.mode === 'order'
      ? `${level.cycle} order ${level.run.join(' ')}`
      : `${level.cycle} ${level.mode} ${String(level.given)}`,
  review: true,
  instruction: strings.dayAfter,
  load: () => import('./DaysAndMonthsActivity.tsx'),
});

import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, type LifeCyclesLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<LifeCyclesLevel>({
  id: 'life-cycles',
  area: 'early-learning',
  group: 'our-world',
  order: 1630,
  bands: ['band-3-5', 'band-6-8', 'band-9-12'],
  follows: ['animal-homes'],
  scales: 'per-band',
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'seedling' },
  kind: 'rounds',
  inputs: ['click', 'drag', 'keyboard'],
  difficulty: {
    'band-3-5': { min: 1, max: 3 },
    'band-6-8': { min: 4, max: 6 },
    'band-9-12': { min: 7, max: MAX_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) =>
    level.mode === 'compare'
      ? `compare-${level.compareId}`
      : `order-${level.cycleId}-${String(level.stages.length)}-${String(level.startOffset)}`,
  instruction: strings.instruction,
  load: () => import('./LifeCyclesActivity.tsx'),
});

import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type InOutLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<InOutLevel>({
  id: 'in-and-out',
  area: 'toy-desktop',
  order: 124,
  bands: ['band-6-8'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'printer' },
  kind: 'rounds',
  inputs: ['click', 'drag', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 5, past: 7 },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) =>
    level.mode === 'find-every'
      ? `every-${level.targetDirection}-${level.cards.map((card) => card.id).join(',')}`
      : `${level.warmup.kind}-${level.cards.map((card) => card.id).join(',')}`,
  instruction: strings.instruction,
  load: () => import('./InAndOutActivity.tsx'),
});

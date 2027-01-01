import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type MixedSetLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<MixedSetLevel>({
  id: 'mixed-set',
  area: 'early-learning',
  group: 'puzzles',
  order: 1740,
  bands: ['band-6-8', 'band-9-12'],
  restrictedTo: 'band-6-8',
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'carousel' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  // Embedded rounds may use drag, pointer-move, or keyboard-only controls.
  oneButtonPlay: false,
  difficulty: {
    'band-6-8': { min: 1, max: 1 },
    'band-9-12': { min: 1, max: 1 },
  },
  roundsPerSession: 1,
  generateLevel,
  questionKey: (level) => String(level.seed),
  instruction: strings.instruction,
  load: () => import('./MixedSetActivity.tsx'),
});

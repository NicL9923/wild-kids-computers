import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_SPLIT_DIFFICULTY, type SplitRectLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<SplitRectLevel>({
  id: 'split-the-rectangle',
  area: 'early-learning',
  group: 'numbers',
  order: 1030,
  bands: ['band-9-12'],
  follows: ['times-tables'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'waffle' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-9-12': { min: 1, max: 6, past: MAX_SPLIT_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) =>
    level.mode === 'fraction'
      ? `frac ${String(level.aNum)}/${String(level.aDen)}x${String(level.bNum)}/${String(level.bDen)}`
      : `${level.mode} ${String(level.rows)}x${String(level.cols)}`,
  review: true,
  instruction: strings.wholeInstruction,
  load: () => import('./SplitTheRectangleActivity.tsx'),
});

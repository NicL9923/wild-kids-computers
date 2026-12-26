import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type OneClickOrTwoLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<OneClickOrTwoLevel>({
  id: 'one-click-or-two',
  area: 'toy-desktop',
  order: 55,
  bands: ['band-6-8', 'band-9-12'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'pointing-finger' },
  kind: 'rounds',
  inputs: ['click', 'double-click', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 4 },
    'band-9-12': { min: 2, max: 6 },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => level.target,
  instruction: strings.instruction,
  load: () => import('./OneClickOrTwoActivity.tsx'),
});

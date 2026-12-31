import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type MineYoursLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<MineYoursLevel>({
  id: 'mine-yours-ask-first',
  area: 'toy-desktop',
  order: 170,
  bands: ['band-6-8', 'band-9-12'],
  safety: true,
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'camera' },
  kind: 'rounds',
  scales: 'per-band',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 3 },
    'band-9-12': { min: 2, max: 5 },
  },
  roundsPerSession: 3,
  generateLevel,
  instruction: strings.instruction,
  load: () => import('./MineYoursAskFirstActivity.tsx'),
});

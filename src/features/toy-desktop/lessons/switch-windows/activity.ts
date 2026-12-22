import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type SwitchLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<SwitchLevel>({
  id: 'switch-windows',
  area: 'toy-desktop',
  order: 30,
  bands: ['band-6-8', 'band-9-12'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/switch-windows' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 6 },
    'band-9-12': { min: 3, max: 7 },
  },
  roundsPerSession: 4,
  generateLevel,
  instruction: strings.instruction,
  load: () => import('./SwitchWindowsActivity.tsx'),
});

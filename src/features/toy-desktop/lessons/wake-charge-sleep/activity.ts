import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type WakeChargeSleepLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<WakeChargeSleepLevel>({
  id: 'wake-charge-sleep',
  area: 'toy-desktop',
  order: 5,
  bands: ['band-3-5', 'band-6-8'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'plug' },
  kind: 'rounds',
  scales: 'per-band',
  inputs: ['click', 'drag', 'keyboard'],
  difficulty: {
    'band-3-5': { min: 1, max: 3 },
    'band-6-8': { min: 2, max: 4 },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => `${String(level.offerShutDown)}-${level.finalAction}-${level.theme}`,
  instruction: strings.instruction,
  load: () => import('./WakeChargeSleepActivity.tsx'),
});

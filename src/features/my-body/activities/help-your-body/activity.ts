import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { HABITS } from '../../parts.ts';
import { generateLevel, MAX_DIFFICULTY, type HabitsLevel } from './level.ts';
import { habitNames, prompts, strings } from './strings.ts';

export default defineActivity<HabitsLevel>({
  id: 'help-your-body',
  area: 'my-body',
  order: 40,
  bands: ['band-3-5', 'band-6-8', 'band-9-12'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'help-your-body/icon' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-3-5': { min: 1, max: 4 },
    'band-6-8': { min: 2, max: MAX_DIFFICULTY },
    'band-9-12': { min: 4, max: MAX_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  spoken: [strings.ready, ...HABITS.map((id) => prompts[id]), ...HABITS.map((id) => habitNames[id])],
  load: () => import('./HelpYourBodyActivity.tsx'),
});

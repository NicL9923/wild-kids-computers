import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { ORGANS } from '../../parts.ts';
import { partName } from '../../strings.ts';
import { generateLevel, MAX_DIFFICULTY, type InsideLevel } from './level.ts';
import { prompts, strings } from './strings.ts';

export default defineActivity<InsideLevel>({
  id: 'inside-your-body',
  area: 'my-body',
  order: 30,
  bands: ['band-3-5', 'band-6-8', 'band-9-12'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'inside-your-body/icon' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-3-5': { min: 1, max: 3 },
    'band-6-8': { min: 2, max: MAX_DIFFICULTY },
    'band-9-12': { min: 4, max: MAX_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  spoken: [strings.ready, ...ORGANS.map((id) => prompts[id]), ...ORGANS.map((id) => partName(id))],
  load: () => import('./InsideYourBodyActivity.tsx'),
});

import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type IsItRealLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<IsItRealLevel>({
  id: 'is-it-real',
  area: 'toy-desktop',
  order: 190,
  bands: ['band-6-8', 'band-9-12'],
  safety: true,
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'thinking-face' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 3 },
    'band-9-12': { min: 2, max: 6, past: 7 },
  },
  roundsPerSession: 4,
  generateLevel,
  instruction: strings.instruction,
  load: () => import('./IsItRealActivity.tsx'),
});

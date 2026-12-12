import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { EXTERNAL } from '../../parts.ts';
import { strings as bodyParts } from '../../strings.ts';
import { generateLevel, MAX_DIFFICULTY, type FindLevel } from './level.ts';
import { prompts, strings } from './strings.ts';

export default defineActivity<FindLevel>({
  id: 'find-the-body-part',
  area: 'my-body',
  order: 10,
  bands: ['band-3-5', 'band-6-8', 'band-9-12'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'find-the-body-part/icon' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-3-5': { min: 1, max: 4 },
    'band-6-8': { min: 3, max: MAX_DIFFICULTY },
    'band-9-12': { min: 5, max: MAX_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  spoken: [strings.ready, ...EXTERNAL.map((id) => prompts[id]), ...EXTERNAL.map((id) => bodyParts[id])],
  load: () => import('./FindThePartActivity.tsx'),
});

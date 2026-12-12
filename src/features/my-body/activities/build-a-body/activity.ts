import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { partName } from '../../strings.ts';
import { generateLevel, MAX_DIFFICULTY, PART_KINDS, type BuildLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<BuildLevel>({
  id: 'build-a-body',
  area: 'my-body',
  order: 50,
  bands: ['band-3-5', 'band-6-8', 'band-9-12'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'build-a-body/icon' },
  kind: 'rounds',
  inputs: ['click', 'drag', 'keyboard'],
  difficulty: {
    'band-3-5': { min: 1, max: MAX_DIFFICULTY },
    'band-6-8': { min: 2, max: MAX_DIFFICULTY },
    'band-9-12': { min: 2, max: MAX_DIFFICULTY },
  },
  roundsPerSession: 3,
  generateLevel,
  spoken: [strings.instruction, ...PART_KINDS.map((kind) => partName(kind))],
  load: () => import('./BuildABodyActivity.tsx'),
});

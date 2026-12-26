import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, type BuildABodyLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<BuildABodyLevel>({
  id: 'build-a-body',
  area: 'early-learning',
  group: 'shapes-and-body',
  order: 360,
  bands: ['band-3-5'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/build-a-body' },
  kind: 'rounds',
  inputs: ['click', 'drag', 'keyboard'],
  difficulty: { 'band-3-5': { min: 1, max: MAX_DIFFICULTY } },
  roundsPerSession: 3,
  generateLevel,
  questionKey: (level) => String(level.child),
  instruction: strings.instruction,
  load: () => import('./BuildABodyActivity.tsx'),
});

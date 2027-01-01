import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, type ShapeBuilderLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<ShapeBuilderLevel>({
  id: 'shape-builder',
  area: 'early-learning',
  group: 'shapes-and-body',
  order: 330,
  bands: ['band-3-5', 'band-6-8'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'rocket' },
  kind: 'rounds',
  inputs: ['click', 'drag', 'keyboard'],
  difficulty: {
    'band-3-5': { min: 1, max: 4 },
    'band-6-8': { min: 3, max: 6, past: MAX_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => `${level.picture.name} ${String(level.canTurn)}`,
  instruction: strings.instruction,
  load: () => import('./ShapeBuilderActivity.tsx'),
});

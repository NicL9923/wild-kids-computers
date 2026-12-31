import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, type TensAndOnesLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<TensAndOnesLevel>({
  id: 'tens-and-ones',
  area: 'early-learning',
  group: 'numbers',
  order: 242,
  bands: ['band-6-8'],
  follows: ['make-ten', 'count-the-flowers'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/tens-and-ones' },
  kind: 'rounds',
  inputs: ['click', 'drag', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: MAX_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => `${level.mode} ${level.ask} ${String(level.target)}`,
  review: true,
  instruction: strings.instruction,
  load: () => import('./TensAndOnesActivity.tsx'),
});

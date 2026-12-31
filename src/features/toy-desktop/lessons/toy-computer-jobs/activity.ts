import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type ToyComputerJobsLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<ToyComputerJobsLevel>({
  id: 'toy-computer-jobs',
  area: 'toy-desktop',
  order: 180,
  bands: ['band-6-8', 'band-9-12'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'toolbox' },
  kind: 'rounds',
  scales: 'per-band',
  inputs: ['click', 'drag', 'keyboard', 'text-entry'],
  difficulty: {
    'band-6-8': { min: 1, max: 4 },
    'band-9-12': { min: 2, max: 6 },
  },
  roundsPerSession: 3,
  generateLevel,
  questionKey: (level) => `${level.job}-${level.sumVariant.answer}`,
  instruction: strings.instruction,
  load: () => import('./ToyComputerJobsActivity.tsx'),
});

import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type NumberRowLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<NumberRowLevel>({
  id: 'number-row',
  area: 'computer-skills',
  order: 135,
  bands: ['band-3-5', 'band-6-8'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/number-row' },
  kind: 'rounds',
  scales: 'per-band',
  inputs: ['keyboard'],
  difficulty: { 'band-3-5': { min: 1, max: 3 }, 'band-6-8': { min: 2, max: 6 } },
  scales: 'per-band',
  roundsPerSession: 4,
  questionKey: (level) => level.digits.join('-'),
  generateLevel,
  instruction: strings.instruction,
  load: () => import('./NumberRowActivity.tsx'),
});

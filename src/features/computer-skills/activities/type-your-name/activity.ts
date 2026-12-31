import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type NameLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<NameLevel>({
  id: 'type-your-name',
  area: 'computer-skills',
  order: 165,
  bands: ['band-3-5', 'band-6-8'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/type-your-name' },
  kind: 'rounds',
  scales: 'per-band',
  inputs: ['keyboard'],
  difficulty: { 'band-3-5': { min: 1, max: 3 }, 'band-6-8': { min: 1, max: 5 } },
  roundsPerSession: 3,
  questionKey: (level) => level.sampleName,
  generateLevel,
  instruction: strings.instruction,
  load: () => import('./TypeYourNameActivity.tsx'),
});

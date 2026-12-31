import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type TeachTheSorterLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<TeachTheSorterLevel>({
  id: 'teach-the-sorter',
  area: 'toy-desktop',
  order: 200,
  bands: ['band-6-8', 'band-9-12'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/teach-the-sorter' },
  kind: 'rounds',
  inputs: ['click', 'drag', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 4 },
    'band-9-12': { min: 2, max: 7, past: 8 },
  },
  roundsPerSession: 3,
  generateLevel,
  questionKey: (level) => level.scenarioId,
  instruction: strings.instruction,
  load: () => import('./TeachTheSorterActivity.tsx'),
});

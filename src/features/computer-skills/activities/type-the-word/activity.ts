import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_WORD_DIFFICULTY, MAX_YOUNG_DIFFICULTY, type TypeWordLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<TypeWordLevel>({
  id: 'type-the-word',
  area: 'computer-skills',
  order: 160,
  bands: ['band-6-8', 'band-9-12'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/type-the-word' },
  kind: 'rounds',
  inputs: ['keyboard', 'text-entry'],
  difficulty: {
    'band-6-8': { min: 1, max: MAX_YOUNG_DIFFICULTY },
    'band-9-12': { min: 5, max: MAX_WORD_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  instruction: strings.instruction,
  load: () => import('./TypeTheWordActivity.tsx'),
});

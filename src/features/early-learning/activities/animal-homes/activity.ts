import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, MAX_PAST_DIFFICULTY, type AnimalHomesLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<AnimalHomesLevel>({
  id: 'animal-homes',
  area: 'early-learning',
  group: 'our-world',
  order: 520,
  bands: ['band-3-5', 'band-6-8'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'nest' },
  kind: 'rounds',
  inputs: ['click', 'drag', 'keyboard'],
  difficulty: {
    'band-3-5': { min: 1, max: 4 },
    'band-6-8': { min: 3, max: MAX_DIFFICULTY, past: MAX_PAST_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) =>
    level.animals
      .map((animal) => animal.id)
      .toSorted()
      .join(' '),
  instruction: strings.instruction,
  load: () => import('./AnimalHomesActivity.tsx'),
});

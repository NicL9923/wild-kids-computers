import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { fractionKey, generateLevel, MAX_FRACTION_DIFFICULTY, type FractionLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<FractionLevel>({
  id: 'fractions',
  area: 'early-learning',
  group: 'numbers',
  order: 280,
  bands: ['band-6-8', 'band-9-12'],
  follows: ['share-it-out'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'pizza' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 5 },
    'band-9-12': { min: 3, max: MAX_FRACTION_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => `${level.mode} ${fractionKey(level.target)}`,
  review: true,
  instruction: strings.findPicture,
  load: () => import('./FractionsActivity.tsx'),
});

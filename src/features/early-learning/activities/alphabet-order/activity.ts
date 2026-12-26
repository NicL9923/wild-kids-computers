import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, type AlphabetOrderLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<AlphabetOrderLevel>({
  id: 'alphabet-order',
  area: 'early-learning',
  group: 'letters',
  order: 150,
  bands: ['band-3-5', 'band-6-8'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/alphabet-order' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-3-5': { min: 1, max: 4 },
    'band-6-8': { min: 2, max: MAX_DIFFICULTY },
  },
  roundsPerSession: 5,
  generateLevel,
  questionKey: (level) =>
    level.mode === 'next' ? `after ${level.run.join('')}` : `order ${level.letters.toSorted().join('')}`,
  instruction: strings.whatComesNext,
  load: () => import('./AlphabetOrderActivity.tsx'),
});

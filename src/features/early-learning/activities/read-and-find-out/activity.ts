import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import {
  generateLevel,
  MAX_CORE_READ_DIFFICULTY,
  MAX_READ_DIFFICULTY,
  MAX_YOUNG_READ_DIFFICULTY,
  type ReadLevel,
} from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<ReadLevel>({
  id: 'read-and-find-out',
  area: 'early-learning',
  group: 'letters',
  order: 190,
  bands: ['band-6-8', 'band-9-12'],
  follows: ['read-and-find-the-picture', 'sentence-builder'],
  reading: 'sentences',
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'glasses' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: MAX_YOUNG_READ_DIFFICULTY },
    'band-9-12': { min: 1, max: MAX_CORE_READ_DIFFICULTY, past: MAX_READ_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => level.passage,
  review: true,
  instruction: strings.instruction,
  load: () => import('./ReadAndFindOutActivity.tsx'),
});

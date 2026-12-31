import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_READ_DIFFICULTY, type ReadLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<ReadLevel>({
  id: 'read-and-find-out',
  area: 'early-learning',
  group: 'letters',
  order: 190,
  bands: ['band-9-12'],
  follows: ['read-and-find-the-picture', 'sentence-builder'],
  reading: 'sentences',
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'glasses' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: { 'band-9-12': { min: 1, max: MAX_READ_DIFFICULTY } },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => level.passage,
  review: true,
  instruction: strings.instruction,
  load: () => import('./ReadAndFindOutActivity.tsx'),
});

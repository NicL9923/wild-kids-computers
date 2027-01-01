import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, sceneKey, type ReadAndFindThePictureLevel } from './level.ts';
import { strings } from './strings.ts';

/** Reading a short sentence for meaning serves band-6-8; hear-it-blend-it serves younger listeners. */
export default defineActivity<ReadAndFindThePictureLevel>({
  id: 'read-and-find-the-picture',
  area: 'early-learning',
  group: 'letters',
  order: 155,
  bands: ['band-6-8'],
  follows: ['sight-words'],
  reading: 'words',
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/read-and-find-the-picture' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: MAX_DIFFICULTY },
  },
  roundsPerSession: 5,
  generateLevel,
  questionKey: (level) => sceneKey(level.answer),
  review: true,
  instruction: strings.instruction,
  load: () => import('./ReadAndFindThePictureActivity.tsx'),
});

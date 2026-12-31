import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, type WordPartsLevel } from './level.ts';
import { strings } from './strings.ts';

/** Building words with prefixes and suffixes serves ages 9 to 12. */
export default defineActivity<WordPartsLevel>({
  id: 'word-parts',
  area: 'early-learning',
  group: 'letters',
  order: 185,
  bands: ['band-9-12'],
  follows: ['missing-letter', 'sight-words'],
  reading: 'words',
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/word-parts' },
  kind: 'rounds',
  inputs: ['click', 'drag', 'keyboard'],
  difficulty: {
    'band-9-12': { min: 1, max: MAX_DIFFICULTY },
  },
  roundsPerSession: 5,
  generateLevel,
  questionKey: (level) => level.word,
  review: true,
  instruction: strings.instruction,
  load: () => import('./WordPartsActivity.tsx'),
});

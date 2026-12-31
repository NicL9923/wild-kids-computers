import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, MAX_YOUNG_DIFFICULTY, type WordPartsLevel } from './level.ts';
import { strings } from './strings.ts';

/** Word parts serves ages 6 to 8 (common prefixes and suffixes) and ages 9 to 12 (splitting long words and roots). */
export default defineActivity<WordPartsLevel>({
  id: 'word-parts',
  area: 'early-learning',
  group: 'letters',
  order: 185,
  bands: ['band-6-8', 'band-9-12'],
  scales: 'per-band',
  follows: ['missing-letter', 'sight-words'],
  reading: 'words',
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/word-parts' },
  kind: 'rounds',
  inputs: ['click', 'drag', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: MAX_YOUNG_DIFFICULTY },
    'band-9-12': { min: 1, max: MAX_DIFFICULTY },
  },
  roundsPerSession: 5,
  generateLevel,
  questionKey: (level) => `${level.mode}-${level.word}`,
  review: true,
  instruction: strings.instruction,
  load: () => import('./WordPartsActivity.tsx'),
});

import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_OLDER_DIFFICULTY, type SentenceBuilderLevel } from './level.ts';
import { strings } from './strings.ts';

/** The tiles are written words, so this serves readers from band-6-8 up. */
export default defineActivity<SentenceBuilderLevel>({
  id: 'sentence-builder',
  area: 'early-learning',
  group: 'letters',
  order: 180,
  bands: ['band-6-8', 'band-9-12'],
  follows: ['read-and-find-the-picture'],
  reading: 'sentences',
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/sentence-builder' },
  kind: 'rounds',
  scales: 'per-band',
  inputs: ['click', 'drag', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 6 },
    'band-9-12': { min: 1, max: MAX_OLDER_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => level.sentence,
  instruction: strings.instruction,
  load: () => import('./SentenceBuilderActivity.tsx'),
});

import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, type ReadAndHearLevel } from './level.ts';
import { strings } from './strings.ts';

/** Reading a printed word without a picture clue serves band-6-8 (and reading-ready 3-5 via something new). */
export default defineActivity<ReadAndHearLevel>({
  id: 'read-and-hear',
  area: 'early-learning',
  group: 'letters',
  order: 1110,
  bands: ['band-6-8'],
  follows: ['sight-words', 'build-the-word'],
  reading: 'words',
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'headphones' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 8, past: MAX_DIFFICULTY },
  },
  roundsPerSession: 5,
  generateLevel,
  questionKey: (level) => `${level.triadId}:${level.answer}`,
  review: true,
  instruction: strings.instruction,
  load: () => import('./ReadAndHearActivity.tsx'),
});

import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, type ShortStoriesLevel } from './level.ts';
import { strings } from './strings.ts';

/** Decodable 4- to 6-page stories with comprehension and event ordering for ages 6 to 8. */
export default defineActivity<ShortStoriesLevel>({
  id: 'short-stories',
  area: 'early-learning',
  group: 'letters',
  order: 1120,
  bands: ['band-6-8'],
  follows: ['read-and-find-the-picture'],
  reading: 'sentences',
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'notebook' },
  kind: 'rounds',
  inputs: ['click', 'drag', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: MAX_DIFFICULTY },
  },
  roundsPerSession: 3,
  generateLevel,
  questionKey: (level) => level.storyId,
  review: true,
  instruction: strings.instruction,
  load: () => import('./ShortStoriesActivity.tsx'),
});

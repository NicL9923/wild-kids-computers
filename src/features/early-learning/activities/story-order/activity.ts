import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, type StoryOrderLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<StoryOrderLevel>({
  id: 'story-order',
  area: 'early-learning',
  group: 'letters',
  order: 1600,
  bands: ['band-3-5', 'band-6-8'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'books' },
  kind: 'rounds',
  inputs: ['click', 'drag', 'keyboard'],
  difficulty: {
    'band-3-5': { min: 1, max: 3 },
    'band-6-8': { min: 4, max: MAX_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => `${level.storyId}-${String(level.beats.length)}-${level.askWhy ? 'why' : 'order'}`,
  instruction: strings.instruction,
  load: () => import('./StoryOrderActivity.tsx'),
});

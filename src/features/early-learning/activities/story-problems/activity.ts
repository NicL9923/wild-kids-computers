import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_STORY_DIFFICULTY, type StoryLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<StoryLevel>({
  id: 'story-problems',
  area: 'early-learning',
  group: 'numbers',
  order: 1010,
  bands: ['band-3-5', 'band-6-8'],
  follows: ['add-and-subtract'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'pear' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-3-5': { min: 1, max: 3 },
    'band-6-8': { min: 3, max: 8, past: MAX_STORY_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => `${level.mode} ${level.setting} ${String(level.first)} ${String(level.second)}`,
  review: true,
  instruction: strings.instruction,
  load: () => import('./StoryProblemsActivity.tsx'),
});

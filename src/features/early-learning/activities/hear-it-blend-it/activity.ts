import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, levelQuestionKey, MAX_DIFFICULTY, type HearItBlendItLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<HearItBlendItLevel>({
  id: 'hear-it-blend-it',
  area: 'early-learning',
  group: 'letters',
  order: 125,
  bands: ['band-3-5', 'band-6-8'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/hear-it-blend-it' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-3-5': { min: 1, max: 4 },
    'band-6-8': { min: 2, max: MAX_DIFFICULTY },
  },
  roundsPerSession: 5,
  generateLevel,
  questionKey: levelQuestionKey,
  review: true,
  instruction: strings.instruction,
  load: () => import('./HearItBlendItActivity.tsx'),
});

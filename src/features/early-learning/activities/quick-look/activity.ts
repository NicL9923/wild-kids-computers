import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, type QuickLookLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<QuickLookLevel>({
  id: 'quick-look',
  area: 'early-learning',
  group: 'numbers',
  order: 205,
  bands: ['band-3-5', 'band-6-8'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'dice' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-3-5': { min: 1, max: 4 },
    'band-6-8': { min: 3, max: MAX_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => `${level.pattern} ${level.choiceMode} ${String(level.answer)}`,
  review: true,
  instruction: strings.instruction,
  load: () => import('./QuickLookActivity.tsx'),
});

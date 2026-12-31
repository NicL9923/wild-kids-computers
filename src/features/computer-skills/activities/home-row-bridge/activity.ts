import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type HomeRowLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<HomeRowLevel>({
  id: 'home-row-bridge',
  area: 'computer-skills',
  order: 1300,
  bands: ['band-6-8'],
  follows: ['type-the-word'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'waving-hand' },
  kind: 'rounds',
  inputs: ['keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 5, past: 7 },
  },
  roundsPerSession: 4,
  questionKey: (level) => `${String(level.difficulty)}:${level.words.join(',')}`,
  generateLevel,
  instruction: strings.instruction,
  load: () => import('./HomeRowBridgeActivity.tsx'),
});

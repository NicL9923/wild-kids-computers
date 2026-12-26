import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, type BigAndLittleLettersLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<BigAndLittleLettersLevel>({
  id: 'big-and-little-letters',
  area: 'early-learning',
  group: 'letters',
  order: 135,
  bands: ['band-3-5', 'band-6-8'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/big-and-little-letters' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-3-5': { min: 1, max: 4 },
    'band-6-8': { min: 3, max: MAX_DIFFICULTY },
  },
  roundsPerSession: 5,
  generateLevel,
  questionKey: (level) => level.answer,
  review: true,
  instruction: strings.instructionShown,
  load: () => import('./BigAndLittleLettersActivity.tsx'),
});

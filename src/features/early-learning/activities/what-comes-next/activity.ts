import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, type WhatComesNextLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<WhatComesNextLevel>({
  id: 'what-comes-next',
  area: 'early-learning',
  group: 'puzzles',
  order: 410,
  bands: ['band-3-5', 'band-6-8', 'band-9-12'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'caterpillar' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-3-5': { min: 1, max: 4 },
    'band-6-8': { min: 3, max: 7 },
    'band-9-12': { min: 8, max: 10, past: MAX_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) =>
    level.mode === 'grow'
      ? `grow ${level.rule} ${level.shown.join(',')}`
      : `${level.kind} ${level.unit} ${JSON.stringify(level.shown)}`,
  instruction: strings.instruction,
  load: () => import('./WhatComesNextActivity.tsx'),
});

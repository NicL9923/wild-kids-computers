import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type PauseAndChooseLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<PauseAndChooseLevel>({
  id: 'pause-and-choose',
  area: 'toy-desktop',
  order: 1310,
  bands: ['band-6-8', 'band-9-12'],
  follows: ['pop-ups-and-tricks'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'tv' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 3 },
    'band-9-12': { min: 2, max: 5, past: 6 },
  },
  roundsPerSession: 3,
  generateLevel,
  questionKey: (level) => `${level.clip.id}:${[...level.activePulls].toSorted().join('+')}`,
  instruction: strings.instruction,
  load: () => import('./PauseAndChooseActivity.tsx'),
});

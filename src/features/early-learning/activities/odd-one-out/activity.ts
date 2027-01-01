import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, MAX_PAST_DIFFICULTY, type OddOneOutLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<OddOneOutLevel>({
  id: 'odd-one-out',
  area: 'early-learning',
  group: 'puzzles',
  order: 420,
  bands: ['band-3-5', 'band-6-8'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/odd-one-out' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-3-5': { min: 1, max: 4 },
    'band-6-8': { min: 2, max: MAX_DIFFICULTY, past: MAX_PAST_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) =>
    level.mode === 'find-every' ? `every ${level.group} ${level.matching.join(',')}` : `${level.group} ${level.odd}`,
  instruction: strings.instruction,
  load: () => import('./OddOneOutActivity.tsx'),
});

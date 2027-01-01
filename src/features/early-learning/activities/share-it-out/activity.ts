import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_SHARE_DIFFICULTY, type ShareLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<ShareLevel>({
  id: 'share-it-out',
  area: 'early-learning',
  group: 'numbers',
  order: 272,
  bands: ['band-6-8', 'band-9-12'],
  follows: ['add-and-subtract', 'skip-counting'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'cookie' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 3 },
    'band-9-12': { min: 3, max: MAX_SHARE_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => `${String(level.total)}/${String(level.groups)}`,
  review: true,
  instruction: strings.share,
  load: () => import('./ShareItOutActivity.tsx'),
});

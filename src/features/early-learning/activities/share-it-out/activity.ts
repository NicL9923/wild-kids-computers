import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_SHARE_DIFFICULTY, type ShareLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<ShareLevel>({
  id: 'share-it-out',
  area: 'early-learning',
  order: 272,
  bands: ['band-9-12'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'basket' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: { 'band-9-12': { min: 1, max: MAX_SHARE_DIFFICULTY } },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => `${String(level.total)}/${String(level.groups)}`,
  review: true,
  spoken: [strings.share, strings.between, strings.plates, strings.howMany, strings.andLeft],
  load: () => import('./ShareItOutActivity.tsx'),
});

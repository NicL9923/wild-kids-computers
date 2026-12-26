import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, type FindThePartLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<FindThePartLevel>({
  id: 'find-the-part',
  area: 'early-learning',
  group: 'shapes-and-body',
  order: 350,
  bands: ['band-3-5'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/find-the-part' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: { 'band-3-5': { min: 1, max: MAX_DIFFICULTY } },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => `${level.view} ${[...level.targets].toSorted().join(' ')}`,
  canFollow: (previous, next) => previous.targets.at(-1) !== next.targets[0],
  // Every round says its own question; this one is only a fallback.
  instruction: strings['ask-head'],
  load: () => import('./FindThePartActivity.tsx'),
});

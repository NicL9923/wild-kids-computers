import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type ToyWebLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<ToyWebLevel>({
  id: 'the-toy-web',
  area: 'toy-desktop',
  order: 185,
  bands: ['band-6-8', 'band-9-12'],
  safety: true,
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'earth' },
  kind: 'rounds',
  scales: 'per-band',
  inputs: ['click', 'keyboard', 'text-entry'],
  difficulty: {
    'band-6-8': { min: 1, max: 4 },
    'band-9-12': { min: 2, max: 7, past: 8 },
  },
  roundsPerSession: 4,
  questionKey: (level) => `${level.mode}:${level.feedTopic ?? level.topicId ?? level.targetPage}:${level.targetPage}`,
  generateLevel,
  instruction: strings.instruction,
  load: () => import('./TheToyWebActivity.tsx'),
});

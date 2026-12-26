import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, type TellTheTimeLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<TellTheTimeLevel>({
  id: 'tell-the-time',
  area: 'early-learning',
  group: 'our-world',
  order: 500,
  bands: ['band-6-8', 'band-9-12'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'alarm-clock' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 6 },
    'band-9-12': { min: 6, max: MAX_DIFFICULTY },
  },
  roundsPerSession: 5,
  generateLevel,
  questionKey: (level) =>
    level.mode === 'elapsed'
      ? `${level.mode} ${String(level.time.hour)}:${String(level.time.minute)} ${String(level.elapsedMinutes ?? 0)}`
      : `${level.mode} ${String(level.time.hour)}:${String(level.time.minute)}`,
  review: true,
  instruction: strings.whatTime,
  load: () => import('./TellTheTimeActivity.tsx'),
});

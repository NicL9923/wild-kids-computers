import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type MessagesLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<MessagesLevel>({
  id: 'messages-and-strangers',
  area: 'toy-desktop',
  order: 160,
  bands: ['band-6-8', 'band-9-12'],
  safety: true,
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'envelope' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 4 },
    'band-9-12': { min: 2, max: 5 },
  },
  roundsPerSession: 3,
  generateLevel,
  questionKey: (level) => [...level.messages].toSorted().join(' '),
  instruction: strings.instruction,
  load: () => import('./MessagesAndStrangersActivity.tsx'),
});

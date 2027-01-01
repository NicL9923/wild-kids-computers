import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type MessageTravelLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<MessageTravelLevel>({
  id: 'how-a-message-travels',
  area: 'toy-desktop',
  order: 1320,
  bands: ['band-9-12'],
  follows: ['the-toy-web'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'phone' },
  kind: 'rounds',
  inputs: ['click', 'drag', 'keyboard'],
  difficulty: {
    'band-9-12': { min: 1, max: 5, past: 6 },
  },
  roundsPerSession: 3,
  generateLevel,
  questionKey: (level) =>
    `${String(level.difficulty)}:${level.theme}:${level.routes.find((r) => r.blocked)?.id ?? 'all'}:${String(level.dropPacketNum ?? 0)}`,
  instruction: strings.instruction,
  load: () => import('./HowAMessageTravelsActivity.tsx'),
});

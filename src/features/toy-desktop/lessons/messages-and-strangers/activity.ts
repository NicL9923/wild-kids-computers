import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type MessagesLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<MessagesLevel>({
  id: 'messages-and-strangers',
  area: 'toy-desktop',
  order: 160,
  bands: ['band-6-8', 'band-9-12'],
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
  spoken: [
    strings.instruction,
    strings.answer,
    strings.leaveIt,
    strings.showGrownUp,
    strings.knowThem,
    strings.dontKnowThem,
    strings.showThis,
    strings.thanks,
    strings.grandmaPark,
    strings.dadDinner,
    strings.auntDrawing,
    strings.friendBall,
    strings.shoesAd,
    strings.stickersAd,
    strings.askPhoto,
    strings.askAddress,
    strings.askMeet,
    strings.unkind,
  ],
  load: () => import('./MessagesAndStrangersActivity.tsx'),
});

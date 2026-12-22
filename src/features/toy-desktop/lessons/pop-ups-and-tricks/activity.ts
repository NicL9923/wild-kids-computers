import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type PopUpsLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<PopUpsLevel>({
  id: 'pop-ups-and-tricks',
  area: 'toy-desktop',
  order: 150,
  bands: ['band-6-8', 'band-9-12'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'stop-sign' },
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
    strings.tellNow,
    strings.closeNow,
    strings.thanks,
    strings.trick,
    strings.closeWindow,
    strings.tellGrownUp,
    strings.freeTablet,
    strings.brokenComputer,
    strings.freeGame,
    strings.freePuppy,
    strings.funnyVideo,
    strings.getIt,
    strings.fixIt,
    strings.playNow,
    strings.yes,
    strings.watch,
  ],
  load: () => import('./PopUpsAndTricksActivity.tsx'),
});

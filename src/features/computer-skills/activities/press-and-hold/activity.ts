import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type HoldLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<HoldLevel>({
  id: 'press-and-hold',
  area: 'computer-skills',
  order: 45,
  bands: ['band-3-5'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/press-and-hold' },
  kind: 'rounds',
  inputs: ['click'],
  // Requires holding a target down for a duration rather than one tap or key press.
  oneButtonPlay: false,
  difficulty: { 'band-3-5': { min: 1, max: 4 } },
  roundsPerSession: 4,
  generateLevel,
  instruction: strings.instruction,
  load: () => import('./PressAndHoldActivity.tsx'),
});

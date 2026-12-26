import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type ShellButtonsLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<ShellButtonsLevel>({
  id: 'shell-buttons',
  area: 'computer-skills',
  order: 5,
  bands: ['band-3-5'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/shell-buttons' },
  kind: 'rounds',
  inputs: ['click'],
  difficulty: { 'band-3-5': { min: 1, max: 2 } },
  roundsPerSession: 2,
  generateLevel,
  instruction: strings.instruction,
  load: () => import('./ShellButtonsActivity.tsx'),
});

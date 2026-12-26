import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type CursorLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<CursorLevel>({
  id: 'put-the-cursor-there',
  area: 'computer-skills',
  order: 175,
  bands: ['band-6-8', 'band-9-12'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/put-the-cursor-there' },
  kind: 'rounds',
  inputs: ['click', 'keyboard', 'text-entry'],
  difficulty: { 'band-6-8': { min: 1, max: 5 }, 'band-9-12': { min: 3, max: 7 } },
  roundsPerSession: 4,
  questionKey: (level) => level.id,
  generateLevel,
  instruction: strings.instruction,
  load: () => import('./PutTheCursorThereActivity.tsx'),
});

import {
  emptySavedGridMazes,
  savedGridMazesSchema,
  type SavedGridMazesState,
} from '../../../../core/activityKit/deeper/gridMaze.ts';
import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_MAZE_DIFFICULTY, type MazeLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<MazeLevel, SavedGridMazesState>({
  id: 'arrow-key-maze',
  area: 'computer-skills',
  order: 140,
  bands: ['band-3-5', 'band-6-8'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/arrow-key-maze' },
  kind: 'rounds',
  inputs: ['keyboard'],
  difficulty: {
    'band-3-5': { min: 1, max: 4 },
    'band-6-8': { min: 3, max: MAX_MAZE_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  instruction: strings.instruction,
  state: { schema: savedGridMazesSchema, defaults: emptySavedGridMazes },
  load: () => import('./ArrowKeyMazeActivity.tsx'),
});

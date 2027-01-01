import {
  emptySavedGridMazes,
  savedGridMazesSchema,
  type SavedGridMazesState,
} from '../../../../core/activityKit/deeper/gridMaze.ts';
import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, type MazeLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<MazeLevel, SavedGridMazesState>({
  id: 'mazes',
  area: 'early-learning',
  group: 'puzzles',
  order: 460,
  bands: ['band-3-5', 'band-6-8', 'band-9-12'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/mazes' },
  kind: 'rounds',
  inputs: ['pointer-move', 'click', 'keyboard'],
  difficulty: {
    'band-3-5': { min: 1, max: 4 },
    'band-6-8': { min: 3, max: 8 },
    'band-9-12': { min: 6, max: MAX_DIFFICULTY },
  },
  roundsPerSession: 3,
  generateLevel,
  instruction: strings.instruction,
  state: { schema: savedGridMazesSchema, defaults: emptySavedGridMazes },
  load: () => import('./MazesActivity.tsx'),
});

import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, type ShapeSorterLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<ShapeSorterLevel>({
  id: 'shape-sorter',
  area: 'early-learning',
  group: 'shapes-and-body',
  order: 310,
  bands: ['band-3-5', 'band-6-8'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'box' },
  kind: 'rounds',
  inputs: ['click', 'drag', 'keyboard'],
  difficulty: {
    'band-3-5': { min: 1, max: 5 },
    'band-6-8': { min: 4, max: MAX_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  // The easy levels use the same few shapes, so their colors and places make the question too.
  questionKey: (level) => level.pieces.map((piece) => `${piece.paint} ${piece.shape}`).join(', '),
  instruction: strings.instruction,
  load: () => import('./ShapeSorterActivity.tsx'),
});

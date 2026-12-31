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
    'band-6-8': { min: 4, max: 8, past: MAX_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => {
    if (level.mode === 'holes') {
      return `holes ${level.pieces.map((piece) => `${piece.paint} ${piece.shape} ${String(piece.turn)}`).join(', ')}`;
    }
    if (level.mode === 'find-all') {
      return `find-all ${level.targetShape} ${level.cards.map((c) => `${c.kind}:${String(c.turn)}`).join(',')}`;
    }
    return `sort-sides ${level.bins.join(',')} ${level.pieces.map((p) => `${p.shape}:${String(p.turn)}`).join(',')}`;
  },
  instruction: strings.instruction,
  load: () => import('./ShapeSorterActivity.tsx'),
});

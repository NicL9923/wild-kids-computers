import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, MAX_PAST_DIFFICULTY, type FindTheSlipSentenceLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<FindTheSlipSentenceLevel>({
  id: 'find-the-slip-sentence',
  area: 'early-learning',
  group: 'letters',
  order: 1720,
  bands: ['band-6-8', 'band-9-12'],
  follows: ['sentence-builder'],
  reading: 'sentences',
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'pencil' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 4 },
    'band-9-12': { min: 3, max: MAX_DIFFICULTY, past: MAX_PAST_DIFFICULTY },
  },
  roundsPerSession: 3,
  generateLevel,
  questionKey: (level) => level.itemId,
  instruction: strings.instruction,
  load: () => import('./FindTheSlipSentenceActivity.tsx'),
});

import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DIFFICULTY, type SpellMoreWordsLevel } from './level.ts';
import { strings } from './strings.ts';

/** Extended phonics spellings (ng, wh, ay, igh, ow, ou, oi, ar, or, er) and two-syllable word building. */
export default defineActivity<SpellMoreWordsLevel>({
  id: 'spell-more-words',
  area: 'early-learning',
  group: 'letters',
  order: 1130,
  bands: ['band-6-8'],
  follows: ['build-the-word'],
  reading: 'words',
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'crayon' },
  kind: 'rounds',
  inputs: ['click', 'drag', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 8, past: MAX_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => `${level.mode}-${level.word}`,
  review: true,
  instruction: strings.instruction,
  load: () => import('./SpellMoreWordsActivity.tsx'),
});

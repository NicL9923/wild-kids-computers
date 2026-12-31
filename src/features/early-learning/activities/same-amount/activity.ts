import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_SAME_DIFFICULTY, type SameLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<SameLevel>({
  id: 'same-amount',
  area: 'early-learning',
  group: 'numbers',
  order: 282,
  bands: ['band-9-12'],
  follows: ['fractions', 'fractions-on-the-line'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'watermelon' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: { 'band-9-12': { min: 1, max: MAX_SAME_DIFFICULTY } },
  roundsPerSession: 4,
  generateLevel,
  questionKey: ({ mode, target, factor }) =>
    `${mode} ${String(target.numerator)}/${String(target.denominator)} ${String(factor)}`,
  review: true,
  instruction: strings.findPicture,
  load: () => import('./SameAmountActivity.tsx'),
});

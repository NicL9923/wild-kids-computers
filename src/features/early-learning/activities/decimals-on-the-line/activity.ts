import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_DECIMAL_DIFFICULTY, type DecimalLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<DecimalLevel>({
  id: 'decimals-on-the-line',
  area: 'early-learning',
  group: 'numbers',
  order: 284,
  bands: ['band-9-12'],
  follows: ['fractions-on-the-line', 'tens-and-ones'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'snail' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: { 'band-9-12': { min: 1, max: MAX_DECIMAL_DIFFICULTY } },
  roundsPerSession: 4,
  generateLevel,
  // The answer counts tenths or hundredths, so the places tell 0.1 from 0.01.
  questionKey: ({ mode, places, answer }) => `${mode} ${String(places)} ${String(answer)}`,
  review: true,
  instruction: strings.atArrow,
  load: () => import('./DecimalsOnTheLineActivity.tsx'),
});

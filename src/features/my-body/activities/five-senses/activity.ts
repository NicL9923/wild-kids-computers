import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { SENSE_PARTS, SENSES } from '../../parts.ts';
import { partName } from '../../strings.ts';
import { generateLevel, MAX_DIFFICULTY, type SensesLevel } from './level.ts';
import { prompts, strings } from './strings.ts';

export default defineActivity<SensesLevel>({
  id: 'five-senses',
  area: 'my-body',
  order: 20,
  bands: ['band-3-5', 'band-6-8', 'band-9-12'],
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'five-senses/icon' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-3-5': { min: 1, max: 2 },
    'band-6-8': { min: 2, max: MAX_DIFFICULTY },
    'band-9-12': { min: 3, max: MAX_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  spoken: [strings.ready, ...SENSES.map((sense) => prompts[sense]), ...SENSE_PARTS.map((id) => partName(id))],
  load: () => import('./FiveSensesActivity.tsx'),
});

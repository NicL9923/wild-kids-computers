import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type PersonOrComputerLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<PersonOrComputerLevel>({
  id: 'person-or-computer',
  area: 'toy-desktop',
  order: 210,
  bands: ['band-6-8', 'band-9-12'],
  safety: true,
  goal: strings.goal,
  title: strings.title,
  icon: { art: 'tiles/person-or-computer' },
  kind: 'rounds',
  scales: 'per-band',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 3 },
    'band-9-12': { min: 2, max: 4 },
  },
  roundsPerSession: 3,
  generateLevel,
  questionKey: (level) => [...level.lines].toSorted().join(' '),
  instruction: strings.instruction,
  load: () => import('./PersonOrComputerActivity.tsx'),
});

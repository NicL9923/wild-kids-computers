import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_MEASURE_DIFFICULTY, type MeasureLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<MeasureLevel>({
  id: 'measure-and-area',
  area: 'early-learning',
  group: 'numbers',
  order: 1020,
  bands: ['band-6-8', 'band-9-12'],
  follows: ['count-the-flowers', 'number-line'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'ruler' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 5 },
    'band-9-12': { min: 4, max: 8, past: MAX_MEASURE_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => {
    if (level.mode === 'units') return `units ${String(level.length)}`;
    if (level.mode === 'ruler') return `ruler ${String(level.start)}-${String(level.end)}`;
    if (level.mode === 'missing-side') return `missing ${String(level.area)}/${String(level.knownSide)}`;
    return `${level.mode} ${String(level.width)}x${String(level.height)}`;
  },
  review: true,
  instruction: strings.unitsInstruction,
  load: () => import('./MeasureAndAreaActivity.tsx'),
});

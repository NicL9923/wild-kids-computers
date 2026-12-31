import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, MAX_MACHINE_DIFFICULTY, type MachineLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<MachineLevel>({
  id: 'number-machine',
  area: 'early-learning',
  group: 'puzzles',
  order: 1040,
  bands: ['band-6-8', 'band-9-12'],
  follows: ['what-comes-next', 'add-and-subtract'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'abacus' },
  kind: 'rounds',
  inputs: ['click', 'keyboard'],
  difficulty: {
    'band-6-8': { min: 1, max: 4 },
    'band-9-12': { min: 3, max: 6, past: MAX_MACHINE_DIFFICULTY },
  },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => `${level.mode} ${level.rule.id} ${String(level.askInput)}`,
  review: true,
  instruction: strings.outputInstruction,
  load: () => import('./NumberMachineActivity.tsx'),
});

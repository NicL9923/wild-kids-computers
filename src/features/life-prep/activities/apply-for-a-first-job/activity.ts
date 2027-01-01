import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type FirstJobLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<FirstJobLevel>({
  id: 'apply-for-a-first-job',
  area: 'life-prep',
  order: 1590,
  bands: ['band-13-17'],
  follows: ['paths-after-school'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { art: 'life-prep/first-job' },
  kind: 'rounds',
  inputs: ['click'],
  difficulty: { 'band-13-17': { min: 1, max: 4, past: 5 } },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => `${level.mode}-${level.resumeStepKind}-${level.removeAnswer}-${level.interviewScenario}`,
  instruction: strings.instruction,
  load: () => import('./ApplyForAFirstJobActivity.tsx'),
});

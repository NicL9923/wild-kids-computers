import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type InsuranceLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<InsuranceLevel>({
  id: 'what-insurance-does',
  area: 'life-prep',
  order: 1580,
  bands: ['band-13-17'],
  follows: ['a-month-of-money'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'umbrella' },
  kind: 'rounds',
  inputs: ['click'],
  difficulty: { 'band-13-17': { min: 1, max: 4, past: 5 } },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => `${level.mode}-${level.scenarioId ?? level.policyType}-${String(level.lossCents)}`,
  instruction: strings.instruction,
  load: () => import('./WhatInsuranceDoesActivity.tsx'),
});

import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { generateLevel, type BorrowingLevel } from './level.ts';
import { strings } from './strings.ts';

export default defineActivity<BorrowingLevel>({
  id: 'what-borrowing-costs',
  area: 'life-prep',
  order: 1520,
  bands: ['band-13-17'],
  follows: ['a-month-of-money'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { art: 'life-prep/borrowing' },
  kind: 'rounds',
  inputs: ['click'],
  difficulty: { 'band-13-17': { min: 1, max: 4, past: 5 } },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => `${level.ask}-${String(level.principalCents)}-${String(level.cardAprBps)}`,
  instruction: strings.instruction,
  load: () => import('./WhatBorrowingCostsActivity.tsx'),
});

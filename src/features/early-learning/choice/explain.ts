import { numberHandle } from '../../../core/strings/shared/index.ts';
import type { ExplainStep } from './useChoiceRound.ts';

/** How far a child counts one at a time before fives are quicker. */
const ONES_UP_TO = 10;

/**
 * The numbers a child says to count `total` things: by ones up to ten, and otherwise by fives
 * and then ones, so an explanation stays short.
 */
export function countingUp(total: number): number[] {
  const fives = total > ONES_UP_TO ? Math.floor(total / 5) : 0;
  const ones = total - fives * 5;
  return [
    ...Array.from({ length: fives }, (_, index) => (index + 1) * 5),
    ...Array.from({ length: ones }, (_, index) => fives * 5 + index + 1),
  ];
}

/** One step for each number, said on its own. */
export function numberSteps(values: readonly number[]): ExplainStep[] {
  return values.map((value) => [numberHandle(value)]);
}

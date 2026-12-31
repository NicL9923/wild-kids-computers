import type { LookBand } from '../../../../core/bands.ts';
import { numberHandle } from '../../../../core/strings/shared/index.ts';
import { countingUp, numberSteps } from '../../choice/explain.ts';
import type { ExplainStep } from '../../choice/useChoiceRound.ts';
import type { AddLevel } from './level.ts';
import { strings } from './strings.ts';

/** How far to count back instead of counting what is left. */
const COUNT_BACK_MOST = 5;

export interface AddExplainPlan {
  readonly steps: readonly ExplainStep[];
  /** Item ids highlighted at `stepIndex`, or empty when no step is active. */
  readonly litIds: (stepIndex: number | null) => ReadonlySet<string>;
}

const cardIds = (prefix: string, count: number) => Array.from({ length: count }, (_, index) => `${prefix}-${index}`);

/**
 * How to explain a round once the tries run out. Ages 3 to 5 count every remaining thing from 1.
 * Older bands count on from the larger group when adding, and count back when taking away a
 * small number that is no bigger than what is left.
 */
export function explainPlan(level: AddLevel, band: LookBand): AddExplainPlan {
  const { operation, first, second, answer } = level;

  if (band !== 'band-3-5' && operation === 'add') {
    const start = Math.max(first, second);
    const added = Math.min(first, second);
    const [bigPrefix, smallPrefix] = first >= second ? ['a', 'b'] : ['b', 'a'];
    const bigIds = cardIds(bigPrefix, start);
    const smallIds = cardIds(smallPrefix, added);
    const steps: ExplainStep[] = [
      [strings.startAt, numberHandle(start)],
      ...Array.from({ length: added }, (_, index) => [numberHandle(start + index + 1)]),
    ];
    return {
      steps,
      litIds: (stepIndex) => {
        if (stepIndex === null) return new Set();
        return new Set([...bigIds, ...smallIds.slice(0, stepIndex)]);
      },
    };
  }

  if (band !== 'band-3-5' && operation === 'subtract' && second <= Math.min(COUNT_BACK_MOST, answer)) {
    const allIds = cardIds('a', first);
    const steps: ExplainStep[] = [
      [strings.startAt, numberHandle(first)],
      ...Array.from({ length: second }, (_, index) => [numberHandle(first - index - 1)]),
    ];
    return {
      steps,
      litIds: (stepIndex) => {
        if (stepIndex === null) return new Set();
        return new Set(allIds.slice(0, Math.max(0, first - stepIndex)));
      },
    };
  }

  const counts = answer === 0 ? [0] : countingUp(answer);
  const aliveIds = operation === 'add' ? [...cardIds('a', first), ...cardIds('b', second)] : cardIds('a', answer);
  return {
    steps: numberSteps(counts),
    litIds: (stepIndex) => {
      if (stepIndex === null) return new Set();
      return new Set(aliveIds.slice(0, counts[stepIndex] ?? 0));
    },
  };
}

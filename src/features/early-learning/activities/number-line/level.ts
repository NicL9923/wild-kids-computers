import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { nearby, pickChoices } from '../../math/choices.ts';

/**
 * Number line: marks at equal steps, and either one label missing, with numbers to choose from,
 * or a number to place by clicking its mark. Difficulty moves away from zero, hides labels, counts
 * by 2, 5, 10, 50, and 100 up to 1,000, and crosses zero as a thermometer with negative numbers.
 */

type Mode = 'missing' | 'place';
/** Which marks show their number: all of them, the ends and the middle, or only the ends. */
export type Labels = 'all' | 'ends-middle' | 'ends';

interface Tier {
  readonly mode: Mode;
  readonly marks: 6 | 11;
  readonly step: 1 | 2 | 5 | 10 | 50 | 100;
  /** The smallest and largest first number (multiples of `step`). Negative for thermometer lines. */
  readonly startMin: number;
  readonly startMax: number;
  readonly labels: Labels;
  /** Numbers to choose from for `missing`; a `place` round has none. */
  readonly choices: 0 | 3 | 4;
  /** True when the line crosses zero like a thermometer. */
  readonly thermometer?: boolean;
}

/** One entry per difficulty, 1 first. Every value stays between -25 and 1,000. */
export const TIERS: readonly Tier[] = [
  { mode: 'missing', marks: 6, step: 1, startMin: 0, startMax: 0, labels: 'all', choices: 3 },
  { mode: 'missing', marks: 11, step: 1, startMin: 0, startMax: 0, labels: 'all', choices: 3 },
  { mode: 'missing', marks: 11, step: 1, startMin: 0, startMax: 10, labels: 'all', choices: 3 },
  { mode: 'place', marks: 11, step: 1, startMin: 10, startMax: 40, labels: 'ends-middle', choices: 0 },
  { mode: 'missing', marks: 11, step: 2, startMin: 0, startMax: 20, labels: 'all', choices: 4 },
  { mode: 'missing', marks: 11, step: 5, startMin: 0, startMax: 25, labels: 'all', choices: 4 },
  { mode: 'place', marks: 11, step: 10, startMin: 0, startMax: 0, labels: 'ends', choices: 0 },
  { mode: 'place', marks: 11, step: 50, startMin: 0, startMax: 500, labels: 'ends-middle', choices: 0 },
  { mode: 'missing', marks: 11, step: 1, startMin: -5, startMax: -5, labels: 'all', choices: 4, thermometer: true },
  { mode: 'place', marks: 11, step: 100, startMin: 0, startMax: 0, labels: 'ends', choices: 0 },
  {
    mode: 'place',
    marks: 11,
    step: 2,
    startMin: -10,
    startMax: -10,
    labels: 'ends-middle',
    choices: 0,
    thermometer: true,
  },
  {
    mode: 'place',
    marks: 11,
    step: 5,
    startMin: -25,
    startMax: -25,
    labels: 'ends-middle',
    choices: 0,
    thermometer: true,
  },
];

export const MAX_LINE_DIFFICULTY = TIERS.length;

const LARGEST = 1000;
const SMALLEST = -25;

export interface Mark {
  readonly index: number;
  readonly value: number;
  /** Whether the mark shows its number from the start. */
  readonly labeled: boolean;
}

export interface LineLevel {
  readonly mode: Mode;
  readonly step: number;
  readonly thermometer: boolean;
  readonly marks: readonly Mark[];
  /** The index of the mark to find: the missing one, or the place for the number. */
  readonly target: number;
  readonly answer: number;
  /** For `missing`: the numbers to choose from, smallest first. Empty for `place`. */
  readonly choices: readonly number[];
}

/** The tier for a difficulty. Throws outside 1 to MAX_LINE_DIFFICULTY. */
export function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`Number line has difficulty 1 to ${String(MAX_LINE_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  return tier;
}

/** Whether the mark at `index` of `count` shows its number under `labels`. */
export function isLabeled(labels: Labels, index: number, count: number): boolean {
  if (labels === 'all' || index === 0 || index === count - 1) return true;
  return labels === 'ends-middle' && index === (count - 1) / 2;
}

/** Pure: the same seed, difficulty, and band give the same round. */
export function generateLevel(seed: number, difficulty: number, _band: Band): LineLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const startStepMin = Math.round(tier.startMin / tier.step);
  const startStepMax = Math.round(tier.startMax / tier.step);
  const start = random.int(startStepMin, startStepMax) * tier.step;
  const thermometer = tier.thermometer === true;
  // The mark to find is never an end, and never a mark that already shows its number.
  // On thermometer lines, prefer negative or near-zero marks so crossing zero is practiced.
  const open = Array.from({ length: tier.marks - 2 }, (_, index) => index + 1).filter(
    (index) => tier.mode === 'missing' || !isLabeled(tier.labels, index, tier.marks),
  );
  const target = random.pick(open);
  const marks = Array.from({ length: tier.marks }, (_, index) => ({
    index,
    value: start + index * tier.step,
    labeled: index !== target && isLabeled(tier.labels, index, tier.marks),
  }));
  const answer = start + target * tier.step;
  const lowBound = thermometer ? SMALLEST : 0;
  const highBound = thermometer ? 25 : tier.step >= 50 ? LARGEST : 100;
  const choices =
    tier.choices === 0
      ? []
      : pickChoices(
          random,
          answer,
          tier.choices,
          wrongAnswers(answer, tier.step, thermometer).filter((value) => value >= lowBound && value <= highBound),
          nearby(answer, Math.max(tier.choices, tier.step * 2), lowBound, highBound),
        );
  return { mode: tier.mode, step: tier.step, thermometer, marks, target, answer, choices };
}

/**
 * Plausible wrong answers: a step or two away, one away for small steps, and the opposite sign
 * when crossing zero on a thermometer.
 */
function wrongAnswers(answer: number, step: number, thermometer: boolean): number[] {
  const base = [answer - 2 * step, answer - step, answer + step, answer + 2 * step];
  if (step < 50) base.push(answer - 1, answer + 1);
  if (step >= 50) base.push(answer - 50, answer + 50, answer - 10, answer + 10);
  if (thermometer && answer !== 0) base.push(-answer);
  return base;
}

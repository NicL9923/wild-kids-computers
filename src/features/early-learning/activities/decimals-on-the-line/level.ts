import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { nearby, pickChoices } from '../../math/choices.ts';

/**
 * Decimals on the line: a number line cut into tenths, then one tenth cut into hundredths. The
 * child names the number an arrow points to, or clicks the mark for a number. Every value here
 * is a whole number of tenths or of hundredths, as the line is cut, so no sum ever lands a hair
 * off its mark.
 */

type Mode = 'read' | 'place';
/** Which marks show their number: the ends and the middle, or only the ends. */
type Labels = 'ends-middle' | 'ends';

interface Tier {
  readonly mode: Mode;
  /** Digits after the point: 1 for a line in tenths, 2 for one in hundredths. */
  readonly places: 1 | 2;
  /** The line starts at ten times a number from `first` to `last`, in its own units. */
  readonly first: number;
  readonly last: number;
  readonly labels: Labels;
}

/** One entry per difficulty, 1 first. */
const TIERS: readonly Tier[] = [
  { mode: 'read', places: 1, first: 0, last: 0, labels: 'ends-middle' },
  { mode: 'place', places: 1, first: 0, last: 0, labels: 'ends' },
  { mode: 'read', places: 1, first: 1, last: 9, labels: 'ends' },
  { mode: 'read', places: 2, first: 0, last: 9, labels: 'ends' },
  { mode: 'place', places: 2, first: 0, last: 9, labels: 'ends' },
  { mode: 'read', places: 2, first: 10, last: 99, labels: 'ends' },
];

export const MAX_DECIMAL_DIFFICULTY = TIERS.length;

/** Every line has ten steps. */
export const MARKS = 11;

/** No line goes past this number. */
const LARGEST = 10;

export interface Mark {
  readonly index: number;
  /** In tenths or hundredths, as the level's `places` says. */
  readonly value: number;
  readonly labeled: boolean;
}

export interface DecimalLevel {
  readonly mode: Mode;
  /** Digits after the point. One mark to the next is one of the last of them. */
  readonly places: 1 | 2;
  readonly marks: readonly Mark[];
  /** The index of the mark to name or to find. */
  readonly target: number;
  /** In the same units as the marks. */
  readonly answer: number;
  /** For `read`: the numbers to choose from, smallest first. Empty for `place`. */
  readonly choices: readonly number[];
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(
      `Decimals on the line has difficulty 1 to ${String(MAX_DECIMAL_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  }
  return tier;
}

const isLabeled = (labels: Labels, index: number) =>
  index === 0 || index === MARKS - 1 || (labels === 'ends-middle' && index === (MARKS - 1) / 2);

/** Pure: the same seed, difficulty, and band give the same round. */
export function generateLevel(seed: number, difficulty: number, _band: Band): DecimalLevel {
  const { mode, places, first, last, labels } = tierFor(difficulty);
  const random = createRandom(seed);
  const start = random.int(first, last) * (MARKS - 1);
  const open = Array.from({ length: MARKS }, (_, index) => index).filter((index) => !isLabeled(labels, index));
  const target = random.pick(open);
  const marks = Array.from({ length: MARKS }, (_, index) => ({
    index,
    value: start + index,
    labeled: isLabeled(labels, index),
  }));
  const answer = start + target;
  const largest = LARGEST * 10 ** places;
  const near = (spread: number) => nearby(answer, spread, 0, largest);
  const choices = mode === 'place' ? [] : pickChoices(random, answer, 4, near(2), near(4));
  return { mode, places, marks, target, answer, choices };
}

/** The digits a number is written with: the whole part, then one for each place. */
export function decimalDigits(value: number, places: 1 | 2): { whole: number; digits: readonly number[] } {
  const scale = 10 ** places;
  const rest = value % scale;
  const digits = places === 1 ? [rest] : [Math.floor(rest / 10), rest % 10];
  return { whole: Math.floor(value / scale), digits };
}

/** The marks counted to the answer from the nearer written end or middle, both included. */
export function walkTo({ marks, target }: DecimalLevel): readonly Mark[] {
  const written = marks.filter((mark) => mark.labeled);
  const [from] = written.toSorted((a, b) => Math.abs(a.index - target) - Math.abs(b.index - target));
  if (from === undefined) return [];
  const direction = from.index < target ? 1 : -1;
  return Array.from({ length: Math.abs(target - from.index) + 1 }, (_, hop) => from.index + hop * direction).flatMap(
    (index) => marks[index] ?? [],
  );
}

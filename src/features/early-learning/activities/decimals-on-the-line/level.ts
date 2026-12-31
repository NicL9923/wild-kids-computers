import type { Band } from '../../../../core/bands.ts';
import { createRandom, type Random } from '../../../../core/activityKit/random.ts';
import { nearby, pickChoices } from '../../math/choices.ts';

/**
 * Decimals on the line: a number line cut into tenths or hundredths, plus comparison rounds where
 * marks stay hidden until after the answer so children reason from place value instead of reading
 * off the line. Classic length traps (such as 0.4 vs 0.35) are mixed with non-trap pairs.
 */

type Mode = 'read' | 'place' | 'compare';
type Labels = 'ends-middle' | 'ends';

interface LineTier {
  readonly mode: 'read' | 'place';
  readonly places: 1 | 2;
  readonly first: number;
  readonly last: number;
  readonly labels: Labels;
}

interface CompareTier {
  readonly mode: 'compare';
  readonly minWhole: number;
  readonly maxWhole: number;
  readonly count: 2 | 3;
}

type Tier = LineTier | CompareTier;

/** One entry per difficulty, 1 first. */
const TIERS: readonly Tier[] = [
  { mode: 'read', places: 1, first: 0, last: 0, labels: 'ends-middle' },
  { mode: 'place', places: 1, first: 0, last: 0, labels: 'ends' },
  { mode: 'read', places: 1, first: 1, last: 9, labels: 'ends' },
  { mode: 'read', places: 2, first: 0, last: 99, labels: 'ends' },
  { mode: 'place', places: 2, first: 0, last: 9, labels: 'ends' },
  { mode: 'compare', minWhole: 0, maxWhole: 0, count: 2 },
  { mode: 'compare', minWhole: 1, maxWhole: 8, count: 2 },
  { mode: 'compare', minWhole: 0, maxWhole: 5, count: 3 },
];

export const MAX_DECIMAL_DIFFICULTY = TIERS.length;
export const MARKS = 11;
const LARGEST = 10;

export interface Mark {
  readonly index: number;
  readonly value: number;
  readonly labeled: boolean;
}

export interface CompareDecimal {
  /** Value in hundredths (e.g., 40 for 0.4, 35 for 0.35). */
  readonly hundredths: number;
  /** How many decimal digits are shown (1 for 0.4, 2 for 0.35). */
  readonly places: 1 | 2;
}

export interface CompareData {
  /** The decimals offered, in display order. */
  readonly items: readonly CompareDecimal[];
  /** Whole-number left end of the reveal line (in hundredths, e.g. 0 or 200). */
  readonly lineStart: number;
  /** True when the larger decimal has fewer written digits than a smaller one (e.g. 0.4 > 0.35). */
  readonly isLengthTrap: boolean;
}

export interface DecimalLevel {
  readonly mode: Mode;
  readonly places: 1 | 2;
  readonly marks: readonly Mark[];
  readonly target: number;
  /** In tenths/hundredths for read/place; in hundredths for compare. */
  readonly answer: number;
  readonly choices: readonly number[];
  /** Present only for `compare` rounds. */
  readonly compare?: CompareData;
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

function generateCompare(random: Random, tier: CompareTier): DecimalLevel {
  const whole = random.int(tier.minWhole, tier.maxWhole);
  const base = whole * 100;
  // Mix classic length traps (e.g. 0.4 vs 0.35, 0.5 vs 0.48) with non-traps (0.4 vs 0.65) so length never gives it away.
  const trap = random.next() < 0.65;
  const items: CompareDecimal[] = [];
  if (trap) {
    const tenth = random.int(2, 9);
    const big: CompareDecimal = { hundredths: base + tenth * 10, places: 1 };
    const smallTenths = Math.max(0, tenth - random.int(1, Math.min(2, tenth)));
    const smallOnes = random.int(1, 9);
    const small: CompareDecimal = { hundredths: base + smallTenths * 10 + smallOnes, places: 2 };
    items.push(big, small);
  } else {
    const smallTenth = random.int(1, 7);
    const small: CompareDecimal = { hundredths: base + smallTenth * 10, places: 1 };
    const bigTenths = random.int(smallTenth + 1, 9);
    const bigOnes = random.int(1, 9);
    const big: CompareDecimal = { hundredths: base + bigTenths * 10 + bigOnes, places: 2 };
    items.push(big, small);
  }
  if (tier.count === 3) {
    const taken = new Set(items.map((item) => item.hundredths));
    let thirdVal = base + random.int(1, 98);
    while (taken.has(thirdVal) || thirdVal % 10 === 0) {
      thirdVal = base + ((thirdVal - base + 7) % 98) + 1;
    }
    items.push({ hundredths: thirdVal, places: 2 });
  }
  const shuffled = random.shuffle(items);
  const answer = Math.max(...shuffled.map((item) => item.hundredths));
  const bestItem = shuffled.find((item) => item.hundredths === answer);
  const isLengthTrap =
    bestItem !== undefined && shuffled.some((item) => item.hundredths < answer && item.places > bestItem.places);
  const marks: Mark[] = Array.from({ length: MARKS }, (_, index) => ({
    index,
    value: whole * 10 + index,
    labeled: index === 0 || index === MARKS - 1 || index === 5,
  }));
  return {
    mode: 'compare',
    places: 2,
    marks,
    target: 0,
    answer,
    choices: shuffled.map((item) => item.hundredths),
    compare: { items: shuffled, lineStart: base, isLengthTrap },
  };
}

/** Pure: the same seed, difficulty, and band give the same round. */
export function generateLevel(seed: number, difficulty: number, _band: Band): DecimalLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  if (tier.mode === 'compare') return generateCompare(random, tier);

  const { mode, places, first, last, labels } = tier;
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

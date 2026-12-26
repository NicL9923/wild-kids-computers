import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { sameValue, type Fraction } from '../fractions/level.ts';

/**
 * Fractions on the line: a number line from 0 to 1 (and later 0 to 2) split into equal parts.
 * - `place`: find the mark for a spoken and written fraction.
 * - `read`: name the fraction the arrow points to.
 * - `compare`: two fractions shown on two aligned lines; pick which one is greater.
 */

type FractionLineMode = 'place' | 'read' | 'compare';

interface Tier {
  readonly mode: FractionLineMode;
  readonly maxWhole: 1 | 2;
  readonly denominators: readonly number[];
}

const TIERS: readonly Tier[] = [
  { mode: 'place', maxWhole: 1, denominators: [2, 4] },
  { mode: 'place', maxWhole: 1, denominators: [3, 4] },
  { mode: 'read', maxWhole: 1, denominators: [2, 3, 4, 6] },
  { mode: 'place', maxWhole: 1, denominators: [5, 6, 8] },
  { mode: 'place', maxWhole: 2, denominators: [2, 3, 4] },
  { mode: 'read', maxWhole: 2, denominators: [3, 4, 6] },
  { mode: 'compare', maxWhole: 1, denominators: [2, 3, 4, 5, 6, 8] },
];

export const MAX_DIFFICULTY = TIERS.length;

export interface LineFraction {
  readonly numerator: number;
  readonly denominator: number;
}

export interface FractionMark {
  readonly index: number;
  readonly value: LineFraction;
  /** Whole numbers (0, 1, 2) are labeled. */
  readonly labeled: boolean;
}

export interface FractionLineLevel {
  readonly mode: FractionLineMode;
  readonly maxWhole: 1 | 2;
  /** For `place` and `read`: the marks along the line. For `compare`: marks of the first line. */
  readonly marks: readonly FractionMark[];
  readonly denominator: number;
  /** Index of the target mark on `marks`. */
  readonly target: number;
  readonly answer: LineFraction;
  /** For `read`: 4 fraction choices, smallest first. For `compare`: the two fractions. Empty for `place`. */
  readonly choices: readonly LineFraction[];
  /** Present only for `compare`: the second fraction and its denominator/mark count. */
  readonly second?: {
    readonly fraction: LineFraction;
    readonly marks: readonly FractionMark[];
    readonly target: number;
  };
}

export const lineFractionKey = (f: LineFraction) => `${String(f.numerator)}/${String(f.denominator)}`;

/** Split a fraction into whole part and proper fraction part (e.g. 7/4 -> { whole: 1, part: 3/4 }). */
export function asMixed(f: LineFraction): { whole: number; part: Fraction | null } {
  const whole = Math.floor(f.numerator / f.denominator);
  const rem = f.numerator % f.denominator;
  if (rem === 0) return { whole, part: null };
  return { whole, part: { numerator: rem, denominator: f.denominator } };
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(
      `Fractions on the line has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  }
  return tier;
}

function buildMarks(maxWhole: 1 | 2, denominator: number): FractionMark[] {
  const steps = maxWhole * denominator;
  return Array.from({ length: steps + 1 }, (_, index) => ({
    index,
    value: { numerator: index, denominator },
    labeled: index % denominator === 0,
  }));
}

/** Pure: the same seed, difficulty, and band give the same round. */
export function generateLevel(seed: number, difficulty: number, _band: Band): FractionLineLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);

  if (tier.mode === 'compare') {
    const maxWhole: 1 | 2 = random.pick([1, 2] as const);
    const firstDen = random.pick(tier.denominators);
    const firstMarks = buildMarks(maxWhole, firstDen);
    const firstMark = random.pick(firstMarks.filter((m) => !m.labeled));
    const eligibleSecond = tier.denominators.filter(
      (d) => d !== firstDen && buildMarks(maxWhole, d).some((m) => !m.labeled && !sameValue(m.value, firstMark.value)),
    );
    const secondDen = random.pick(eligibleSecond);
    const secondMarks = buildMarks(maxWhole, secondDen);
    const secondMark = random.pick(secondMarks.filter((m) => !m.labeled && !sameValue(m.value, firstMark.value)));
    const firstVal = firstMark.value.numerator / firstMark.value.denominator;
    const secondVal = secondMark.value.numerator / secondMark.value.denominator;
    const answer = firstVal > secondVal ? firstMark.value : secondMark.value;
    const choices = [firstMark.value, secondMark.value];
    return {
      mode: 'compare',
      maxWhole,
      marks: firstMarks,
      denominator: firstDen,
      target: firstMark.index,
      answer,
      choices,
      second: {
        fraction: secondMark.value,
        marks: secondMarks,
        target: secondMark.index,
      },
    };
  }

  const denominator = random.pick(tier.denominators);
  const marks = buildMarks(tier.maxWhole, denominator);
  const open = marks.filter((m) => !m.labeled);
  const targetMark = random.pick(open);
  const answer = targetMark.value;

  if (tier.mode === 'place') {
    // Halves on 0 to 1 would leave only one selectable mark, so show quarter marks instead.
    const lineDenominator = tier.maxWhole === 1 && denominator === 2 ? 4 : denominator;
    const lineMarks = lineDenominator === denominator ? marks : buildMarks(tier.maxWhole, lineDenominator);
    const placedTarget = lineMarks.find((mark) => !mark.labeled && sameValue(mark.value, answer)) ?? targetMark;
    return {
      mode: 'place',
      maxWhole: tier.maxWhole,
      marks: lineMarks,
      denominator: lineDenominator,
      target: placedTarget.index,
      answer,
      choices: [],
    };
  }

  // Read mode: pick up to 3 distinct distractors (same denominator or nearby values), never equal to answer.
  const otherOpen = open.filter((m) => m.index !== targetMark.index).map((m) => m.value);
  const altPool: LineFraction[] = [];
  for (const d of tier.denominators) {
    for (let n = 1; n < tier.maxWhole * d; n += 1) {
      if (n % d === 0) continue;
      altPool.push({ numerator: n, denominator: d });
    }
  }
  const wrong: LineFraction[] = [];
  for (const candidate of [...random.shuffle(otherOpen), ...random.shuffle(altPool)]) {
    if (wrong.length === 3) break;
    if ([answer, ...wrong].some((existing) => sameValue(existing, candidate))) continue;
    wrong.push(candidate);
  }
  const choices = [answer, ...wrong].toSorted((a, b) => a.numerator / a.denominator - b.numerator / b.denominator);
  return {
    mode: 'read',
    maxWhole: tier.maxWhole,
    marks,
    denominator,
    target: targetMark.index,
    answer,
    choices,
  };
}

/** The marks counted from the nearest labeled whole number to the target mark. */
export function walkTo({ marks, target }: Pick<FractionLineLevel, 'marks' | 'target'>): readonly FractionMark[] {
  const written = marks.filter((mark) => mark.labeled);
  const [from] = written.toSorted((a, b) => Math.abs(a.index - target) - Math.abs(b.index - target));
  if (from === undefined) return [];
  const direction = from.index < target ? 1 : -1;
  return Array.from({ length: Math.abs(target - from.index) + 1 }, (_, hop) => from.index + hop * direction).flatMap(
    (index) => marks[index] ?? [],
  );
}

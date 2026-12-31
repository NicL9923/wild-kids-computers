import type { Band } from '../../../../core/bands.ts';
import { createRandom, type Random } from '../../../../core/activityKit/random.ts';
import { sameValue, type Fraction } from '../fractions/level.ts';

/**
 * Fractions on the line: a number line from 0 to 1 (and later 0 to 2) split into equal parts.
 * - `place`: find the mark for a spoken and written fraction.
 * - `read`: name the fraction the arrow points to.
 * - `compare`: two fractions shown on two aligned lines; pick which one is greater.
 * - `jump`: join (add) or separate (subtract) fractions by moving along the line, first with
 *   like denominators (especially eighths) and then with unlike denominators.
 */

type FractionLineMode = 'place' | 'read' | 'compare' | 'jump';
type JumpOperation = 'add' | 'subtract';

interface Tier {
  readonly mode: FractionLineMode;
  readonly maxWhole: 1 | 2;
  readonly denominators: readonly number[];
  /** True for jump tiers that combine unlike denominators (e.g. halves and fourths or eighths). */
  readonly unlike?: boolean;
}

const TIERS: readonly Tier[] = [
  { mode: 'place', maxWhole: 1, denominators: [2, 4] },
  { mode: 'place', maxWhole: 1, denominators: [3, 4] },
  { mode: 'read', maxWhole: 1, denominators: [2, 3, 4, 6] },
  { mode: 'place', maxWhole: 1, denominators: [5, 6, 8] },
  { mode: 'place', maxWhole: 2, denominators: [2, 3, 4] },
  { mode: 'read', maxWhole: 2, denominators: [3, 4, 6] },
  { mode: 'compare', maxWhole: 1, denominators: [2, 3, 4, 5, 6, 8] },
  { mode: 'jump', maxWhole: 1, denominators: [8, 4, 6], unlike: false },
  { mode: 'jump', maxWhole: 1, denominators: [4, 6, 8], unlike: true },
  { mode: 'jump', maxWhole: 2, denominators: [4, 6, 8], unlike: true },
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

interface JumpProblem {
  readonly operation: JumpOperation;
  readonly start: LineFraction;
  readonly delta: LineFraction;
  /** Mark index of `start` on `marks`. */
  readonly startIndex: number;
  readonly unlike: boolean;
}

export interface FractionLineLevel {
  readonly mode: FractionLineMode;
  readonly maxWhole: 1 | 2;
  readonly marks: readonly FractionMark[];
  readonly denominator: number;
  /** Index of the target mark on `marks`. */
  readonly target: number;
  readonly answer: LineFraction;
  /** For `read`: 4 choices. For `compare`: 2 choices. Empty for `place` and `jump`. */
  readonly choices: readonly LineFraction[];
  /** Present only for `compare`. */
  readonly second?: {
    readonly fraction: LineFraction;
    readonly marks: readonly FractionMark[];
    readonly target: number;
  };
  /** Present only for `jump`. */
  readonly jump?: JumpProblem;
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

interface UnlikeCandidate {
  readonly common: number;
  readonly start: LineFraction;
  readonly delta: LineFraction;
  readonly operation: JumpOperation;
  readonly startIndex: number;
  readonly targetIndex: number;
}

const UNLIKE_PAIRS: Readonly<Record<1 | 2, readonly UnlikeCandidate[]>> = {
  1: [
    {
      common: 4,
      start: { numerator: 1, denominator: 2 },
      delta: { numerator: 1, denominator: 4 },
      operation: 'add',
      startIndex: 2,
      targetIndex: 3,
    },
    {
      common: 4,
      start: { numerator: 1, denominator: 4 },
      delta: { numerator: 1, denominator: 2 },
      operation: 'add',
      startIndex: 1,
      targetIndex: 3,
    },
    {
      common: 4,
      start: { numerator: 3, denominator: 4 },
      delta: { numerator: 1, denominator: 2 },
      operation: 'subtract',
      startIndex: 3,
      targetIndex: 1,
    },
    {
      common: 6,
      start: { numerator: 1, denominator: 2 },
      delta: { numerator: 1, denominator: 6 },
      operation: 'add',
      startIndex: 3,
      targetIndex: 4,
    },
    {
      common: 6,
      start: { numerator: 1, denominator: 3 },
      delta: { numerator: 1, denominator: 6 },
      operation: 'add',
      startIndex: 2,
      targetIndex: 3,
    },
    {
      common: 6,
      start: { numerator: 1, denominator: 2 },
      delta: { numerator: 1, denominator: 3 },
      operation: 'add',
      startIndex: 3,
      targetIndex: 5,
    },
    {
      common: 6,
      start: { numerator: 5, denominator: 6 },
      delta: { numerator: 1, denominator: 3 },
      operation: 'subtract',
      startIndex: 5,
      targetIndex: 3,
    },
    {
      common: 6,
      start: { numerator: 2, denominator: 3 },
      delta: { numerator: 1, denominator: 2 },
      operation: 'subtract',
      startIndex: 4,
      targetIndex: 1,
    },
    {
      common: 8,
      start: { numerator: 1, denominator: 2 },
      delta: { numerator: 1, denominator: 8 },
      operation: 'add',
      startIndex: 4,
      targetIndex: 5,
    },
    {
      common: 8,
      start: { numerator: 1, denominator: 2 },
      delta: { numerator: 3, denominator: 8 },
      operation: 'add',
      startIndex: 4,
      targetIndex: 7,
    },
    {
      common: 8,
      start: { numerator: 1, denominator: 4 },
      delta: { numerator: 3, denominator: 8 },
      operation: 'add',
      startIndex: 2,
      targetIndex: 5,
    },
    {
      common: 8,
      start: { numerator: 7, denominator: 8 },
      delta: { numerator: 1, denominator: 2 },
      operation: 'subtract',
      startIndex: 7,
      targetIndex: 3,
    },
    {
      common: 8,
      start: { numerator: 7, denominator: 8 },
      delta: { numerator: 1, denominator: 4 },
      operation: 'subtract',
      startIndex: 7,
      targetIndex: 5,
    },
    {
      common: 8,
      start: { numerator: 3, denominator: 4 },
      delta: { numerator: 3, denominator: 8 },
      operation: 'subtract',
      startIndex: 6,
      targetIndex: 3,
    },
  ],
  2: [
    {
      common: 4,
      start: { numerator: 3, denominator: 4 },
      delta: { numerator: 1, denominator: 2 },
      operation: 'add',
      startIndex: 3,
      targetIndex: 5,
    },
    {
      common: 4,
      start: { numerator: 5, denominator: 4 },
      delta: { numerator: 1, denominator: 2 },
      operation: 'add',
      startIndex: 5,
      targetIndex: 7,
    },
    {
      common: 4,
      start: { numerator: 5, denominator: 4 },
      delta: { numerator: 1, denominator: 2 },
      operation: 'subtract',
      startIndex: 5,
      targetIndex: 3,
    },
    {
      common: 4,
      start: { numerator: 7, denominator: 4 },
      delta: { numerator: 1, denominator: 2 },
      operation: 'subtract',
      startIndex: 7,
      targetIndex: 5,
    },
    {
      common: 6,
      start: { numerator: 5, denominator: 6 },
      delta: { numerator: 1, denominator: 2 },
      operation: 'add',
      startIndex: 5,
      targetIndex: 8,
    },
    {
      common: 6,
      start: { numerator: 2, denominator: 3 },
      delta: { numerator: 1, denominator: 2 },
      operation: 'add',
      startIndex: 4,
      targetIndex: 7,
    },
    {
      common: 6,
      start: { numerator: 7, denominator: 6 },
      delta: { numerator: 1, denominator: 3 },
      operation: 'subtract',
      startIndex: 7,
      targetIndex: 5,
    },
    {
      common: 6,
      start: { numerator: 5, denominator: 3 },
      delta: { numerator: 1, denominator: 2 },
      operation: 'subtract',
      startIndex: 10,
      targetIndex: 7,
    },
    {
      common: 8,
      start: { numerator: 5, denominator: 8 },
      delta: { numerator: 1, denominator: 2 },
      operation: 'add',
      startIndex: 5,
      targetIndex: 9,
    },
    {
      common: 8,
      start: { numerator: 7, denominator: 8 },
      delta: { numerator: 3, denominator: 4 },
      operation: 'add',
      startIndex: 7,
      targetIndex: 13,
    },
    {
      common: 8,
      start: { numerator: 11, denominator: 8 },
      delta: { numerator: 1, denominator: 2 },
      operation: 'subtract',
      startIndex: 11,
      targetIndex: 7,
    },
    {
      common: 8,
      start: { numerator: 5, denominator: 4 },
      delta: { numerator: 5, denominator: 8 },
      operation: 'subtract',
      startIndex: 10,
      targetIndex: 5,
    },
  ],
};

function generateJump(random: Random, tier: Tier): FractionLineLevel {
  if (tier.unlike === true) {
    const picked = random.pick(UNLIKE_PAIRS[tier.maxWhole]);
    const marks = buildMarks(tier.maxWhole, picked.common);
    return {
      mode: 'jump',
      maxWhole: tier.maxWhole,
      marks,
      denominator: picked.common,
      target: picked.targetIndex,
      answer: { numerator: picked.targetIndex, denominator: picked.common },
      choices: [],
      jump: {
        operation: picked.operation,
        start: picked.start,
        delta: picked.delta,
        startIndex: picked.startIndex,
        unlike: true,
      },
    };
  }
  const denominator = random.pick(tier.denominators);
  const marks = buildMarks(tier.maxWhole, denominator);
  const operation: JumpOperation = random.pick(['add', 'subtract'] as const);
  const top = tier.maxWhole * denominator - 1;
  const startIndex = operation === 'add' ? random.int(1, Math.max(1, top - 2)) : random.int(3, top);
  const maxStep = operation === 'add' ? top - startIndex : startIndex - 1;
  const stepCount = random.int(1, Math.max(1, Math.min(maxStep, denominator - 1)));
  const targetIndex = operation === 'add' ? startIndex + stepCount : startIndex - stepCount;
  return {
    mode: 'jump',
    maxWhole: tier.maxWhole,
    marks,
    denominator,
    target: targetIndex,
    answer: { numerator: targetIndex, denominator },
    choices: [],
    jump: {
      operation,
      start: { numerator: startIndex, denominator },
      delta: { numerator: stepCount, denominator },
      startIndex,
      unlike: false,
    },
  };
}

/** Pure: the same seed, difficulty, and band give the same round. */
export function generateLevel(seed: number, difficulty: number, _band: Band): FractionLineLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);

  if (tier.mode === 'jump') return generateJump(random, tier);

  if (tier.mode === 'compare') {
    const maxWhole = tier.maxWhole;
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

/** The marks counted from the nearest labeled whole number (or jump start) to the target mark. */
export function walkTo({
  marks,
  target,
  jump,
}: Pick<FractionLineLevel, 'marks' | 'target' | 'jump'>): readonly FractionMark[] {
  if (jump !== undefined) {
    const direction = jump.startIndex < target ? 1 : -1;
    return Array.from(
      { length: Math.abs(target - jump.startIndex) + 1 },
      (_, hop) => jump.startIndex + hop * direction,
    ).flatMap((index) => marks[index] ?? []);
  }
  const written = marks.filter((mark) => mark.labeled);
  const [from] = written.toSorted((a, b) => Math.abs(a.index - target) - Math.abs(b.index - target));
  if (from === undefined) return [];
  const direction = from.index < target ? 1 : -1;
  return Array.from({ length: Math.abs(target - from.index) + 1 }, (_, hop) => from.index + hop * direction).flatMap(
    (index) => marks[index] ?? [],
  );
}

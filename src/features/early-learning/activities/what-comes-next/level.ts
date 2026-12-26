import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import type { strings as colors } from '../../../../core/strings/shared/colors.ts';
import { ALL_PICTURES, type Picture } from '../../logic/pictures.ts';
import { nearby, pickChoices } from '../../math/choices.ts';

/**
 * What comes next: repeating patterns of pictures or shapes for ages 3 to 8, and growing number
 * and block patterns for ages 9 to 12.
 *
 * Repeating rows always show the unit at least twice in full, starting from its first item.
 * Growing rows always show at least four terms, name their rule when answered, and reject any
 * round where a second simple rule fits the shown terms and predicts a wrong choice.
 */

/** Shapes, each in its own color, so a shape is never told apart by color alone. */
export const SHAPES = ['circle', 'square', 'triangle', 'star', 'heart', 'diamond'] as const;

export type ShapeId = (typeof SHAPES)[number];

/** Each shape keeps one color, so the shape and the color both tell it apart. */
export const SHAPE_COLORS = {
  circle: 'red',
  square: 'blue',
  triangle: 'yellow',
  star: 'green',
  heart: 'purple',
  diamond: 'orange',
} as const satisfies Readonly<Record<ShapeId, keyof typeof colors>>;

type PatternKind = 'pictures' | 'shapes';

/** A pattern unit written as letters, one letter per kind of item: "aab" is two of one, then one of another. */
type Unit = string;

interface RepeatTier {
  readonly mode: 'repeat';
  readonly units: readonly Unit[];
  /** The fewest and most items the row shows before the empty box. */
  readonly shown: readonly [min: number, max: number];
  /** Choices offered, the answer included. */
  readonly choices: number;
}

export type GrowRuleId =
  | 'add-1'
  | 'add-2'
  | 'add-3'
  | 'add-4'
  | 'add-5'
  | 'double'
  | 'times-3'
  | 'staircase'
  | 'squares'
  | 'growing-step';

export type GrowVisual = 'squares' | 'staircase' | 'grid' | 'doubling';

interface GrowSpec {
  readonly rule: GrowRuleId;
  readonly visual: GrowVisual;
  readonly terms: readonly [number, number, number, number, number];
}

interface GrowTier {
  readonly mode: 'grow';
  readonly specs: readonly GrowSpec[];
  readonly choices: number;
}

type Tier = RepeatTier | GrowTier;

const ADD_SPECS: readonly GrowSpec[] = [
  { rule: 'add-1', visual: 'squares', terms: [2, 3, 4, 5, 6] },
  { rule: 'add-1', visual: 'squares', terms: [4, 5, 6, 7, 8] },
  { rule: 'add-2', visual: 'squares', terms: [1, 3, 5, 7, 9] },
  { rule: 'add-2', visual: 'squares', terms: [2, 4, 6, 8, 10] },
  { rule: 'add-2', visual: 'squares', terms: [3, 5, 7, 9, 11] },
  { rule: 'add-2', visual: 'squares', terms: [4, 6, 8, 10, 12] },
  { rule: 'add-3', visual: 'squares', terms: [1, 4, 7, 10, 13] },
  { rule: 'add-3', visual: 'squares', terms: [2, 5, 8, 11, 14] },
  { rule: 'add-3', visual: 'squares', terms: [3, 6, 9, 12, 15] },
  { rule: 'add-4', visual: 'squares', terms: [1, 5, 9, 13, 17] },
  { rule: 'add-4', visual: 'squares', terms: [2, 6, 10, 14, 18] },
  { rule: 'add-5', visual: 'squares', terms: [2, 7, 12, 17, 22] },
];

const STAIR_SPECS: readonly GrowSpec[] = [
  { rule: 'staircase', visual: 'staircase', terms: [1, 3, 6, 10, 15] },
  { rule: 'staircase', visual: 'staircase', terms: [3, 6, 10, 15, 21] },
  { rule: 'squares', visual: 'grid', terms: [1, 4, 9, 16, 25] },
  { rule: 'squares', visual: 'grid', terms: [4, 9, 16, 25, 36] },
  { rule: 'growing-step', visual: 'squares', terms: [1, 2, 4, 7, 11] },
  { rule: 'growing-step', visual: 'squares', terms: [3, 4, 6, 9, 13] },
  { rule: 'growing-step', visual: 'squares', terms: [2, 4, 7, 11, 16] },
];

const MULTIPLY_SPECS: readonly GrowSpec[] = [
  { rule: 'double', visual: 'doubling', terms: [1, 2, 4, 8, 16] },
  { rule: 'double', visual: 'doubling', terms: [2, 4, 8, 16, 32] },
  { rule: 'double', visual: 'doubling', terms: [3, 6, 12, 24, 48] },
  { rule: 'double', visual: 'doubling', terms: [4, 8, 16, 32, 64] },
  { rule: 'double', visual: 'doubling', terms: [5, 10, 20, 40, 80] },
  { rule: 'times-3', visual: 'doubling', terms: [1, 3, 9, 27, 81] },
];

/** One entry per difficulty, 1 first. Levels 1 to 7 repeat; levels 8 to 10 grow by a rule. */
const TIERS: readonly Tier[] = [
  { mode: 'repeat', units: ['ab'], shown: [4, 5], choices: 3 },
  { mode: 'repeat', units: ['ab'], shown: [4, 7], choices: 3 },
  { mode: 'repeat', units: ['aab', 'abb'], shown: [6, 8], choices: 3 },
  { mode: 'repeat', units: ['abc'], shown: [6, 8], choices: 3 },
  { mode: 'repeat', units: ['aabb', 'abbc', 'aabc', 'abcc'], shown: [8, 10], choices: 3 },
  { mode: 'repeat', units: ['abcd', 'aabb', 'abbc'], shown: [8, 10], choices: 4 },
  { mode: 'repeat', units: ['aabbc', 'abcde', 'abacd', 'aabbcc', 'abcdef', 'aabcdd'], shown: [12, 17], choices: 4 },
  { mode: 'grow', specs: ADD_SPECS, choices: 4 },
  { mode: 'grow', specs: STAIR_SPECS, choices: 4 },
  { mode: 'grow', specs: MULTIPLY_SPECS, choices: 4 },
];

export const MAX_DIFFICULTY = TIERS.length;

export type PatternItem = Picture | ShapeId;

export const isShape = (item: PatternItem): item is ShapeId => (SHAPES as readonly string[]).includes(item);

export interface RepeatLevel {
  readonly mode: 'repeat';
  readonly kind: PatternKind;
  /** The repeating unit as letters, such as "aab". */
  readonly unit: Unit;
  /** The row before the empty box. */
  readonly shown: readonly PatternItem[];
  readonly answer: PatternItem;
  /** In screen order. The answer is one of them, and every item of the unit is too. */
  readonly choices: readonly PatternItem[];
}

export interface GrowLevel {
  readonly mode: 'grow';
  readonly rule: GrowRuleId;
  readonly visual: GrowVisual;
  /** The terms shown before the empty box (always at least four). */
  readonly shown: readonly number[];
  readonly answer: number;
  /** In screen order, smallest first or shuffled without ambiguity. */
  readonly choices: readonly number[];
}

export type WhatComesNextLevel = RepeatLevel | GrowLevel;

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`What comes next has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  return tier;
}

/** The item at `index`. Throws past the end, which is a mistake in this file's tables. */
function at<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new RangeError(`No item at ${String(index)} of ${String(items.length)}.`);
  return item;
}

/**
 * Every next value predicted by simple rules that fit all of `shown`. Used to reject ambiguous
 * rounds where a second simple rule also explains the shown terms and matches a different choice.
 */
export function simpleRulePredictions(shown: readonly number[]): number[] {
  const predictions: number[] = [];
  const n = shown.length;
  if (n < 3) return predictions;
  const last = at(shown, n - 1);
  const diffs = Array.from({ length: n - 1 }, (_, i) => at(shown, i + 1) - at(shown, i));

  // 1. Constant difference.
  const firstDiff = at(diffs, 0);
  if (diffs.every((d) => d === firstDiff)) predictions.push(last + firstDiff);

  // 2. Constant whole-number ratio >= 2.
  const first = at(shown, 0);
  if (first > 0 && at(shown, 1) % first === 0) {
    const ratio = at(shown, 1) / first;
    if (ratio >= 2 && shown.every((val, i) => i === 0 || val === at(shown, i - 1) * ratio)) {
      predictions.push(last * ratio);
    }
  }

  // 3. Constant second difference (staircase, squares, +1/+2/+3...).
  if (diffs.length >= 2) {
    const secondDiff = at(diffs, 1) - firstDiff;
    if (diffs.every((d, i) => d === firstDiff + i * secondDiff)) {
      predictions.push(last + at(diffs, diffs.length - 1) + secondDiff);
    }
  }

  // 4. Fibonacci-like sum of previous two.
  if (shown.every((val, i) => i < 2 || val === at(shown, i - 1) + at(shown, i - 2))) {
    predictions.push(last + at(shown, n - 2));
  }

  // 5. Multiply by 2 then add a small constant (-2..2, excluding 0).
  for (const offset of [-2, -1, 1, 2]) {
    if (shown.every((val, i) => i === 0 || val === at(shown, i - 1) * 2 + offset)) {
      predictions.push(last * 2 + offset);
    }
  }

  // 6. Alternating difference (requires at least 4 terms).
  if (diffs.length >= 3 && diffs.every((d, i) => i < 2 || d === at(diffs, i - 2))) {
    const nextDiff = at(diffs, diffs.length - 2);
    predictions.push(last + nextDiff);
  }

  return [...new Set(predictions)];
}

/** Pure: the same seed and difficulty give the same row. The band does not change it. */
export function generateLevel(seed: number, difficulty: number, _band: Band): WhatComesNextLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);

  if (tier.mode === 'grow') {
    const spec = random.pick(tier.specs);
    const shown = spec.terms.slice(0, 4);
    const answer = at(spec.terms, 4);
    const rulePredictions = new Set(simpleRulePredictions(shown));
    // Every shown sequence must match exactly one simple rule, the one that yields `answer`.
    if (rulePredictions.size !== 1 || !rulePredictions.has(answer)) {
      throw new Error(`Growing pattern ${shown.join(',')} is ambiguous: ${[...rulePredictions].join(',')}`);
    }
    const near = nearby(answer, 4, 1, 100).filter((value) => !rulePredictions.has(value));
    const wide = nearby(answer, 12, 1, 100).filter((value) => !rulePredictions.has(value));
    const choices = pickChoices(random, answer, tier.choices, near, wide);
    return { mode: 'grow', rule: spec.rule, visual: spec.visual, shown, answer, choices };
  }

  const unit = random.pick(tier.units);
  const kind: PatternKind = random.pick(['pictures', 'shapes'] as const);
  const pool: readonly PatternItem[] = kind === 'pictures' ? ALL_PICTURES : SHAPES;
  // One item per letter, in order of first appearance, and the distractors after them. They come
  // from one draw, so none repeats.
  const kinds = [...new Set(unit.split(''))];
  const drawn = random.sample(pool, Math.max(kinds.length, tier.choices));
  // Every tier's shortest row holds its longest unit twice; the level test checks it.
  const length = random.int(tier.shown[0], tier.shown[1]);
  const sequence = Array.from({ length: length + 1 }, (_, index) =>
    at(drawn, kinds.indexOf(at(unit.split(''), index % unit.length))),
  );
  return {
    mode: 'repeat',
    kind,
    unit,
    shown: sequence.slice(0, length),
    answer: at(sequence, length),
    choices: random.shuffle(drawn),
  };
}

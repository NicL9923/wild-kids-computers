import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { nearby, pickChoices } from '../../math/choices.ts';

/**
 * Quick look (subitizing): dots in dice-like or ten-frame patterns. The child presses to cover
 * them with a leaf whenever they are ready, and can lift the leaf to look again as often as they
 * like. No timer and no peek counter.
 */

export type PatternKind = 'dice' | 'ten-frame' | 'two-dice';
type ChoiceMode = 'dots' | 'numeral';

interface Tier {
  readonly min: number;
  readonly max: number;
  readonly pattern: PatternKind;
  readonly choiceMode: ChoiceMode;
  readonly choices: 3 | 4;
}

const TIERS: readonly Tier[] = [
  { min: 1, max: 3, pattern: 'dice', choiceMode: 'dots', choices: 3 },
  { min: 1, max: 4, pattern: 'dice', choiceMode: 'dots', choices: 3 },
  { min: 1, max: 5, pattern: 'dice', choiceMode: 'numeral', choices: 3 },
  { min: 2, max: 5, pattern: 'dice', choiceMode: 'numeral', choices: 4 },
  { min: 3, max: 6, pattern: 'dice', choiceMode: 'numeral', choices: 4 },
  { min: 4, max: 8, pattern: 'ten-frame', choiceMode: 'numeral', choices: 4 },
  { min: 5, max: 10, pattern: 'two-dice', choiceMode: 'numeral', choices: 4 },
  { min: 6, max: 10, pattern: 'ten-frame', choiceMode: 'numeral', choices: 4 },
];

export const MAX_DIFFICULTY = TIERS.length;

export interface DotSpot {
  /** Normalized 0..100 coordinates inside the card. */
  readonly x: number;
  readonly y: number;
}

/** Classic die pip positions in a 0..100 box. */
const DICE_SPOTS: Readonly<Record<number, readonly DotSpot[]>> = {
  0: [],
  1: [{ x: 50, y: 50 }],
  2: [
    { x: 26, y: 26 },
    { x: 74, y: 74 },
  ],
  3: [
    { x: 24, y: 24 },
    { x: 50, y: 50 },
    { x: 76, y: 76 },
  ],
  4: [
    { x: 26, y: 26 },
    { x: 74, y: 26 },
    { x: 26, y: 74 },
    { x: 74, y: 74 },
  ],
  5: [
    { x: 24, y: 24 },
    { x: 76, y: 24 },
    { x: 50, y: 50 },
    { x: 24, y: 76 },
    { x: 76, y: 76 },
  ],
  6: [
    { x: 26, y: 20 },
    { x: 74, y: 20 },
    { x: 26, y: 50 },
    { x: 74, y: 50 },
    { x: 26, y: 80 },
    { x: 74, y: 80 },
  ],
};

/** Coordinates for `count` dots in a dice, ten-frame, or two-dice layout (viewBox 0..100 x 0..100 or 0..200 x 0..100). */
export function dotLayout(count: number, pattern: PatternKind): { width: number; dots: readonly DotSpot[] } {
  if (pattern === 'dice') {
    const spots = DICE_SPOTS[count];
    if (spots !== undefined) return { width: 100, dots: spots };
  }
  if (pattern === 'two-dice') {
    const left = Math.min(5, Math.ceil(count / 2));
    const right = count - left;
    const leftDots = (DICE_SPOTS[left] ?? []).map((p) => ({ x: p.x * 0.85 + 8, y: p.y }));
    const rightDots = (DICE_SPOTS[right] ?? []).map((p) => ({ x: p.x * 0.85 + 108, y: p.y }));
    return { width: 200, dots: [...leftDots, ...rightDots] };
  }
  // Ten-frame: 2 rows of 5 dots.
  const dots: DotSpot[] = [];
  for (let i = 0; i < count; i += 1) {
    const row = Math.floor(i / 5);
    const col = i % 5;
    dots.push({ x: 20 + col * 40, y: 30 + row * 40 });
  }
  return { width: 200, dots };
}

export interface QuickLookLevel {
  readonly answer: number;
  readonly pattern: PatternKind;
  readonly choiceMode: ChoiceMode;
  readonly choices: readonly number[];
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`Quick look has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  return tier;
}

/** Pure: the same seed, difficulty, and band give the same round. */
export function generateLevel(seed: number, difficulty: number, _band: Band): QuickLookLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const answer = random.int(tier.min, tier.max);
  const choiceMin = Math.max(1, tier.min);
  const choiceMax = Math.max(tier.max, choiceMin + tier.choices - 1);
  // Keep dot-pattern choices inside the tier's own small range (never past 5 for ages 3 to 5).
  const choices = pickChoices(
    random,
    answer,
    tier.choices,
    nearby(answer, 2, choiceMin, choiceMax),
    nearby(answer, 4, choiceMin, choiceMax),
  );
  return { answer, pattern: tier.pattern, choiceMode: tier.choiceMode, choices };
}

import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { nearby, pickChoices } from '../../math/choices.ts';

/**
 * Quick look (subitizing): dots in varied arrangements (dice, scattered clusters, lines, paired
 * rows, two-dice, and ten-frames) so children learn to see small amounts in many layouts. The
 * child presses to cover them with a leaf whenever ready, and can lift the leaf to look again as
 * often as they like. No timer and no peek counter.
 */

export type PatternKind = 'dice' | 'scattered' | 'line' | 'pair-rows' | 'ten-frame' | 'two-dice';
type ChoiceMode = 'dots' | 'numeral';

interface Tier {
  readonly min: number;
  readonly max: number;
  readonly patterns: readonly PatternKind[];
  readonly choiceMode: ChoiceMode;
  readonly choices: 3 | 4;
}

const TIERS: readonly Tier[] = [
  { min: 1, max: 3, patterns: ['dice', 'line'], choiceMode: 'dots', choices: 3 },
  { min: 1, max: 4, patterns: ['dice', 'scattered', 'line'], choiceMode: 'dots', choices: 3 },
  { min: 1, max: 5, patterns: ['dice', 'scattered', 'pair-rows'], choiceMode: 'numeral', choices: 3 },
  { min: 2, max: 5, patterns: ['dice', 'scattered', 'pair-rows'], choiceMode: 'numeral', choices: 4 },
  { min: 3, max: 6, patterns: ['dice', 'scattered', 'pair-rows'], choiceMode: 'numeral', choices: 4 },
  { min: 4, max: 8, patterns: ['ten-frame', 'pair-rows'], choiceMode: 'numeral', choices: 4 },
  { min: 5, max: 10, patterns: ['two-dice', 'pair-rows'], choiceMode: 'numeral', choices: 4 },
  { min: 6, max: 10, patterns: ['ten-frame', 'two-dice'], choiceMode: 'numeral', choices: 4 },
];

export const MAX_DIFFICULTY = TIERS.length;

export interface DotSpot {
  /** Normalized 0..100 (or 0..200 for wide patterns) coordinates inside the card. */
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

/** Non-dice scattered clusters inside 0..100 with generous separation so dots never touch. */
const SCATTERED_SPOTS: Readonly<Record<number, readonly DotSpot[]>> = {
  1: [{ x: 38, y: 42 }],
  2: [
    { x: 28, y: 66 },
    { x: 68, y: 34 },
  ],
  3: [
    { x: 50, y: 22 },
    { x: 24, y: 72 },
    { x: 76, y: 68 },
  ],
  4: [
    { x: 24, y: 30 },
    { x: 66, y: 22 },
    { x: 36, y: 74 },
    { x: 78, y: 64 },
  ],
  5: [
    { x: 22, y: 26 },
    { x: 54, y: 18 },
    { x: 80, y: 46 },
    { x: 28, y: 74 },
    { x: 62, y: 78 },
  ],
  6: [
    { x: 22, y: 24 },
    { x: 54, y: 18 },
    { x: 82, y: 32 },
    { x: 20, y: 66 },
    { x: 50, y: 58 },
    { x: 78, y: 78 },
  ],
};

/** Coordinates for `count` dots in the chosen pattern. */
export function dotLayout(count: number, pattern: PatternKind): { width: number; dots: readonly DotSpot[] } {
  if (pattern === 'dice') {
    const spots = DICE_SPOTS[count];
    if (spots !== undefined) return { width: 100, dots: spots };
  }
  if (pattern === 'scattered') {
    const spots = SCATTERED_SPOTS[count];
    if (spots !== undefined) return { width: 100, dots: spots };
  }
  if (pattern === 'line') {
    const width = count <= 4 ? 100 : 200;
    const step = (width - 32) / Math.max(count - 1, 1);
    const startX = count === 1 ? width / 2 : 16;
    return {
      width,
      dots: Array.from({ length: count }, (_, i) => ({ x: Math.round(startX + i * step), y: 50 })),
    };
  }
  if (pattern === 'pair-rows') {
    const cols = Math.ceil(count / 2);
    const width = cols <= 3 ? 100 : 200;
    const step = cols === 1 ? 0 : (width - 40) / (cols - 1);
    const startX = cols === 1 ? width / 2 : 20;
    const dots: DotSpot[] = [];
    for (let i = 0; i < count; i += 1) {
      const col = Math.floor(i / 2);
      const row = i % 2;
      dots.push({ x: Math.round(startX + col * step), y: row === 0 ? 30 : 70 });
    }
    return { width, dots };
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
  const pattern = random.pick(tier.patterns);
  const choiceMin = Math.max(1, tier.min);
  const choiceMax = Math.max(tier.max, choiceMin + tier.choices - 1);
  const choices = pickChoices(
    random,
    answer,
    tier.choices,
    nearby(answer, 2, choiceMin, choiceMax),
    nearby(answer, 4, choiceMin, choiceMax),
  );
  return { answer, pattern, choiceMode: tier.choiceMode, choices };
}

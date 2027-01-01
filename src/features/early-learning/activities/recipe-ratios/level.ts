import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';
import { nearby, pickChoices } from '../../math/choices.ts';

/**
 * Recipe ratios: scales a kitchen recipe in a ratio table (double, triple, halve, multi-step
 * scaling, and unit-rate scaling in `past`). Includes the classic additive mistake
 * `baseB + (targetA - baseA)` as a distractor so the activity can explain why multiplying keeps
 * the taste the same.
 */

export type RecipeId = 'pancakes' | 'smoothie' | 'trail-mix' | 'lemonade';

interface RecipeSpec {
  readonly id: RecipeId;
  readonly emojiA: EmojiId;
  readonly emojiB: EmojiId;
}

const RECIPES: readonly RecipeSpec[] = [
  { id: 'pancakes', emojiA: 'milk', emojiB: 'egg' },
  { id: 'smoothie', emojiA: 'strawberry', emojiB: 'banana' },
  { id: 'trail-mix', emojiA: 'peanuts', emojiB: 'blueberries' },
  { id: 'lemonade', emojiA: 'lemon', emojiB: 'honey' },
];

interface RatioRow {
  readonly a: number;
  readonly b: number | null;
}

export interface RatioLevel {
  readonly recipeId: RecipeId;
  readonly emojiA: EmojiId;
  readonly emojiB: EmojiId;
  /** The given recipe row. */
  readonly baseA: number;
  readonly baseB: number;
  /** The scaled amount of ingredient A that determines the missing amount of B. */
  readonly targetA: number;
  /** All rows shown in the ratio table (last row has `b: null` as the unknown). */
  readonly rows: readonly RatioRow[];
  /** The additive-thinking trap `baseB + (targetA - baseA)` when distinct from `answer`. */
  readonly additiveTrap: number;
  readonly answer: number;
  readonly choices: readonly number[];
}

interface TierSpec {
  /** Allowed pairs of [fromMultiplier, toMultiplier] applied to a coprime unit ratio (uA, uB). */
  readonly scales: readonly (readonly [from: number, to: number])[];
  /** Whether an intermediate helper row (e.g. unit row) is shown in the table. */
  readonly showBridge: boolean;
}

const TIERS: readonly TierSpec[] = [
  { scales: [[1, 2]], showBridge: false },
  {
    scales: [
      [1, 3],
      [1, 4],
    ],
    showBridge: false,
  },
  {
    scales: [
      [2, 1],
      [3, 1],
    ],
    showBridge: false,
  },
  {
    scales: [
      [1, 3],
      [1, 4],
      [1, 5],
      [2, 6],
    ],
    showBridge: true,
  },
  {
    scales: [
      [2, 3],
      [2, 5],
      [4, 6],
    ],
    showBridge: true,
  },
  {
    scales: [
      [2, 5],
      [3, 5],
      [4, 6],
      [4, 10],
      [6, 9],
    ],
    showBridge: false,
  },
];

export const MAX_RATIO_DIFFICULTY = TIERS.length;

/** Small base ingredient pairs where a !== b so scaling stays clear and non-trivial. */
const UNIT_PAIRS: readonly (readonly [number, number])[] = [
  [1, 2],
  [1, 3],
  [1, 4],
  [1, 5],
  [2, 3],
  [3, 2],
  [2, 5],
  [3, 4],
  [4, 3],
  [3, 5],
  [4, 5],
  [5, 4],
];

function tierFor(difficulty: number): TierSpec {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(
      `Recipe ratios has difficulty 1 to ${String(MAX_RATIO_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  }
  return tier;
}

/** Pure: the same seed, difficulty, and band give the same round. */
export function generateLevel(seed: number, difficulty: number, _band: Band): RatioLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const recipe = random.pick(RECIPES);
  const [fromMult, toMult] = random.pick(tier.scales);
  // Keep at least three integers strictly between baseB and answer so choices stay directional
  // (never <= baseB when scaling up or >= baseB when scaling down) without skewing slot order.
  const eligiblePairs = UNIT_PAIRS.filter(([, uB]) => {
    const gap = Math.abs(toMult - fromMult) * uB;
    if (toMult < fromMult) return gap >= 4 && uB * toMult >= 4;
    return gap >= 4;
  });
  const [uA, uB] = random.pick(eligiblePairs.length > 0 ? eligiblePairs : UNIT_PAIRS);

  const baseA = uA * fromMult;
  const baseB = uB * fromMult;
  const targetA = uA * toMult;
  const answer = uB * toMult;

  const rows: RatioRow[] = [{ a: baseA, b: baseB }];
  if (tier.showBridge && fromMult > 1 && toMult > 1 && fromMult !== toMult) {
    rows.push({ a: uA, b: uB });
  } else if (tier.showBridge && fromMult === 1 && toMult >= 3) {
    rows.push({ a: uA * 2, b: uB * 2 });
  }
  rows.push({ a: targetA, b: null });

  // Scaling up must offer choices strictly greater than baseB; scaling down must offer choices strictly below baseB.
  const minChoice = targetA > baseA ? baseB + 1 : 1;
  const maxChoice = targetA < baseA ? baseB - 1 : 99;
  const additiveTrap = baseB + (targetA - baseA);
  const traps = [additiveTrap, answer + uB, answer - uB, answer + 1, answer - 1, answer + 2, answer - 2].filter(
    (v) => v >= minChoice && v <= maxChoice,
  );
  const choices = pickChoices(random, answer, 4, traps, nearby(answer, 8, minChoice, maxChoice));

  return {
    recipeId: recipe.id,
    emojiA: recipe.emojiA,
    emojiB: recipe.emojiB,
    baseA,
    baseB,
    targetA,
    rows,
    additiveTrap,
    answer,
    choices,
  };
}

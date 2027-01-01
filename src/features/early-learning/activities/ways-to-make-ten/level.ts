import { canonicalPairKey } from '../../../../core/activityKit/deeper/findEveryWay.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';

/**
 * All the ways to make ten: given a target sum and a row of number cards, the child finds every
 * unordered pair of cards (including doubles) that adds to the target, and presses "I found them
 * all" when ready. Each tier offers three distinct targets so no session repeats a question.
 */

interface Tier {
  readonly targets: readonly number[];
  readonly minCard: number;
  readonly maxCard: number;
}

const TIERS: readonly Tier[] = [
  { targets: [5, 6, 7], minCard: 1, maxCard: 6 },
  { targets: [6, 7, 8], minCard: 1, maxCard: 7 },
  { targets: [8, 9, 10], minCard: 1, maxCard: 9 },
  { targets: [9, 10, 11], minCard: 1, maxCard: 10 },
  { targets: [10, 11, 12], minCard: 1, maxCard: 11 },
  { targets: [11, 12, 13], minCard: 2, maxCard: 11 },
  { targets: [12, 13, 14], minCard: 2, maxCard: 12 },
  { targets: [14, 15, 16], minCard: 3, maxCard: 13 },
];

export const MAX_DIFFICULTY = 6;
export const MAX_PAST_DIFFICULTY = TIERS.length;

export interface NumberPair {
  readonly a: number;
  readonly b: number;
  readonly key: string;
}

export interface WaysToMakeTenLevel {
  readonly target: number;
  /** Ordered number cards offered on screen. */
  readonly cards: readonly number[];
  /** Every distinct unordered pair (a <= b) from `cards` whose sum equals `target`. */
  readonly expectedPairs: readonly NumberPair[];
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(
      `Ways to make ten has difficulty 1 to ${String(MAX_PAST_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  }
  return tier;
}

/** Computes every distinct unordered pair (a <= b) from `cards` that adds to `target`. */
export function pairsForTarget(target: number, cards: readonly number[]): NumberPair[] {
  const cardSet = new Set(cards);
  const pairs: NumberPair[] = [];
  for (const a of cards) {
    const b = target - a;
    if (a <= b && cardSet.has(b)) {
      pairs.push({ a, b, key: canonicalPairKey(a, b) });
    }
  }
  return pairs;
}

/** Pure: same seed and difficulty always produce the same target and expected pairs. */
export function generateLevel(seed: number, difficulty: number, _band: Band): WaysToMakeTenLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const target = random.pick(tier.targets);
  const maxCard = Math.min(tier.maxCard, target - tier.minCard);
  const cards = Array.from({ length: maxCard - tier.minCard + 1 }, (_, i) => tier.minCard + i);
  const expectedPairs = pairsForTarget(target, cards);
  return { target, cards, expectedPairs };
}

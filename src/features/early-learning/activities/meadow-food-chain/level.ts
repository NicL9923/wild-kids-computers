import type { Band } from '../../../../core/bands.ts';
import { createRandom, type Random } from '../../../../core/activityKit/random.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';
import { FOOD_CHAINS, PREDICT_ANSWER, type ChainId, type PredictKey } from './chains.ts';

/**
 * Meadow food chain: build a food chain with arrows pointing from food to eater, then remove one
 * link and predict what happens to the rest of the meadow.
 */

interface Tier {
  readonly minLinks: number;
  readonly maxLinks: number;
  /** On tier 1, the first link starts anchored so the child learns the arrow direction immediately. */
  readonly anchorFirst: boolean;
}

const TIERS: readonly Tier[] = [
  { minLinks: 3, maxLinks: 3, anchorFirst: true },
  { minLinks: 3, maxLinks: 3, anchorFirst: false },
  { minLinks: 3, maxLinks: 4, anchorFirst: false },
  { minLinks: 4, maxLinks: 4, anchorFirst: false },
  { minLinks: 4, maxLinks: 5, anchorFirst: false },
  { minLinks: 4, maxLinks: 5, anchorFirst: false },
  { minLinks: 4, maxLinks: 5, anchorFirst: false },
];

export const MAX_DIFFICULTY = 6;
export const MAX_PAST_DIFFICULTY = TIERS.length;

export interface FoodChainLevel {
  readonly chainId: ChainId;
  /** Links in energy-flow order: arrow points from links[i] -> links[i+1] (to the eater). */
  readonly links: readonly EmojiId[];
  /** Links in the tray, shuffled out of chain order. */
  readonly tray: readonly EmojiId[];
  readonly anchorFirst: boolean;
  /** Index of the link removed in step 2. */
  readonly removedIndex: number;
  /** Shuffled prediction choices for step 2. */
  readonly choices: readonly PredictKey[];
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(
      `Meadow food chain has difficulty 1 to ${String(MAX_PAST_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  }
  return tier;
}

function shuffledLinks(random: Random, expected: readonly EmojiId[]): EmojiId[] {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const order = random.shuffle(expected);
    if (!order.every((id, index) => id === expected[index])) return order;
  }
  return [...expected.slice(1), ...expected.slice(0, 1)];
}

const PREDICT_KEYS: readonly PredictKey[] = [PREDICT_ANSWER, 'x', 'y'];

/** Pure: same seed and difficulty give the same food chain and prediction choices. */
export function generateLevel(seed: number, difficulty: number, _band: Band): FoodChainLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const eligible = FOOD_CHAINS.filter(
    (chain) => chain.links.length >= tier.minLinks && chain.links.length <= tier.maxLinks,
  );
  const picked = random.pick(eligible);
  const open = tier.anchorFirst ? picked.links.slice(1) : picked.links;
  return {
    chainId: picked.id,
    links: picked.links,
    tray: shuffledLinks(random, open),
    anchorFirst: tier.anchorFirst,
    removedIndex: picked.removedIndex,
    choices: random.shuffle(PREDICT_KEYS),
  };
}

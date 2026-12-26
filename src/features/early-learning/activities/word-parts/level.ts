import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import {
  ALL_ITEMS,
  COMPUTER_PREFIX_ITEMS,
  COMPUTER_SUFFIX_ITEMS,
  EVERYDAY_ITEMS,
  type AffixKind,
  type WordPartItem,
} from './words.ts';

/**
 * Word parts: a short meaning clue, a base word with an empty slot before (prefix) or after
 * (suffix) it, and affix tiles to drag or click into the slot. Starts with computer and app
 * words, then adds everyday prefixes and suffixes.
 */

interface Tier {
  readonly items: readonly WordPartItem[];
  readonly tileCount: number;
}

const COMPUTER_ITEMS: readonly WordPartItem[] = [...COMPUTER_PREFIX_ITEMS, ...COMPUTER_SUFFIX_ITEMS];

/** One entry per difficulty, 1 first. */
const TIERS: readonly Tier[] = [
  { items: COMPUTER_PREFIX_ITEMS, tileCount: 3 },
  { items: COMPUTER_ITEMS, tileCount: 3 },
  { items: EVERYDAY_ITEMS, tileCount: 3 },
  { items: ALL_ITEMS, tileCount: 4 },
];

export const MAX_DIFFICULTY = TIERS.length;

type TileId = `tile-${number}`;

interface AffixTile {
  readonly id: TileId;
  readonly affix: string;
}

export interface WordPartsLevel {
  readonly word: string;
  readonly base: string;
  readonly affix: string;
  readonly kind: AffixKind;
  /** The affix tiles in screen order: one right answer and distractors. */
  readonly tiles: readonly AffixTile[];
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`Word parts has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  return tier;
}

/** Pure: the same seed and difficulty give the same round in every band. */
export function generateLevel(seed: number, difficulty: number, _band: Band): WordPartsLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const item = random.pick(tier.items);
  const wrong = random.sample(item.distractors, tier.tileCount - 1);
  const order = random.shuffle([item.affix, ...wrong]);
  return {
    word: item.word,
    base: item.base,
    affix: item.affix,
    kind: item.kind,
    tiles: order.map((affix, index): AffixTile => ({ id: `tile-${index}`, affix })),
  };
}

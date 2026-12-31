import { isBandAtLeast, type Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import {
  ALL_ITEMS,
  COMPUTER_PREFIX_ITEMS,
  COMPUTER_SUFFIX_ITEMS,
  EARLY_ALL_ITEMS,
  EARLY_INFLECTION_ITEMS,
  EARLY_PREFIX_ITEMS,
  EARLY_SUFFIX_ITEMS,
  EVERYDAY_ITEMS,
  ROOT_ITEMS,
  SPLIT_WORD_ITEMS,
  type AffixKind,
  type WordPartItem,
} from './words.ts';

/**
 * Word parts:
 * - Ages 6 to 8 (levels 1 to 4): build words with `un-`, `re-`, `-s`, `-ing`, `-ed`, `-ful`, `-less`.
 * - Ages 9 to 12 (levels 1 to 6):
 *   - Levels 1-2: computer and everyday prefixes and suffixes.
 *   - Levels 3-4: split long words into their three parts (prefix + base + suffix).
 *   - Levels 5-6: build words with Greek and Latin roots (`tele`, `graph`, `port`, `bio`, `geo`, etc.).
 */

export const MAX_YOUNG_DIFFICULTY = 4;
export const MAX_DIFFICULTY = 6;

type TileId = `tile-${number}`;

export interface PartTile {
  readonly id: TileId;
  readonly value: string;
}

export interface AffixWordLevel {
  readonly mode: 'affix' | 'root';
  readonly word: string;
  readonly base: string;
  readonly affix: string;
  readonly kind: AffixKind;
  readonly tiles: readonly PartTile[];
}

export interface SplitWordLevel {
  readonly mode: 'split';
  readonly word: string;
  readonly parts: readonly [string, string, string];
  readonly tiles: readonly PartTile[];
}

export type WordPartsLevel = AffixWordLevel | SplitWordLevel;

interface AffixTier {
  readonly mode: 'affix' | 'root';
  readonly items: readonly WordPartItem[];
  readonly tileCount: number;
}

interface SplitTier {
  readonly mode: 'split';
  readonly spareCount: 1 | 2;
}

type Tier = AffixTier | SplitTier;

const COMPUTER_ITEMS: readonly WordPartItem[] = [...COMPUTER_PREFIX_ITEMS, ...COMPUTER_SUFFIX_ITEMS];

const YOUNG_TIERS: readonly AffixTier[] = [
  { mode: 'affix', items: EARLY_PREFIX_ITEMS, tileCount: 3 },
  { mode: 'affix', items: EARLY_INFLECTION_ITEMS, tileCount: 3 },
  { mode: 'affix', items: EARLY_SUFFIX_ITEMS, tileCount: 3 },
  { mode: 'affix', items: EARLY_ALL_ITEMS, tileCount: 4 },
];

const OLDER_TIERS: readonly Tier[] = [
  { mode: 'affix', items: COMPUTER_ITEMS, tileCount: 3 },
  { mode: 'affix', items: [...EVERYDAY_ITEMS, ...ALL_ITEMS], tileCount: 4 },
  { mode: 'split', spareCount: 1 },
  { mode: 'split', spareCount: 2 },
  { mode: 'root', items: ROOT_ITEMS, tileCount: 3 },
  { mode: 'root', items: ROOT_ITEMS, tileCount: 4 },
];

function tierFor(difficulty: number, band: Band): Tier {
  const list = isBandAtLeast(band, 'band-9-12') ? OLDER_TIERS : YOUNG_TIERS;
  const tier = list[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`Word parts has difficulty 1 to ${String(list.length)}, not ${String(difficulty)}.`);
  }
  return tier;
}

/** Pure: the same seed, difficulty, and band give the same round. */
export function generateLevel(seed: number, difficulty: number, band: Band): WordPartsLevel {
  const tier = tierFor(difficulty, band);
  const random = createRandom(seed);

  if (tier.mode === 'split') {
    const item = random.pick(SPLIT_WORD_ITEMS);
    const spares = item.spares.slice(0, tier.spareCount);
    let order = random.shuffle([...item.parts, ...spares]);
    const ofWord = order.flatMap((part, index) => (item.parts.includes(part) ? [index] : []));
    const [first, second] = ofWord;
    if (
      ofWord.map((index) => order[index]).join('|') === item.parts.join('|') &&
      first !== undefined &&
      second !== undefined
    ) {
      order = order.with(first, item.parts[1]).with(second, item.parts[0]);
    }
    return {
      mode: 'split',
      word: item.word,
      parts: item.parts,
      tiles: order.map((value, index): PartTile => ({ id: `tile-${index}`, value })),
    };
  }

  const item = random.pick(tier.items);
  const wrong = random.sample(item.distractors, tier.tileCount - 1);
  const order = random.shuffle([item.affix, ...wrong]);
  return {
    mode: tier.mode,
    word: item.word,
    base: item.base,
    affix: item.affix,
    kind: item.kind,
    tiles: order.map((value, index): PartTile => ({ id: `tile-${index}`, value })),
  };
}

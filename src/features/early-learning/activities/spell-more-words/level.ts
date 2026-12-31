import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';
import { ALPHABET } from '../../reading/alphabet.ts';
import {
  ALL_DIGRAPHS,
  ALL_VOWEL_TEAMS,
  graphemeCueForWord,
  graphemesOf,
  graphemeSound,
  isAnyDigraph,
  isAnyVowelTeam,
  isRControlled,
  R_CONTROLLED,
  sameGraphemeSound,
  type Grapheme,
} from '../../reading/phonics.ts';
import {
  ALL_GRAPHEME_WORDS,
  ALL_SYLLABLE_CHUNKS,
  ALL_SYLLABLE_WORDS,
  AY_IGH_WORDS,
  CLOSED_SYLLABLE_WORDS,
  MIXED_SYLLABLE_WORDS,
  NG_WH_WORDS,
  OW_OU_OI_WORDS,
  R_CONTROLLED_WORDS,
  R_SYLLABLE_WORDS,
  type GraphemeWordItem,
  type SyllableWordItem,
} from './words.ts';

/**
 * Spell more words: levels 1 to 5 build words using extended grapheme tiles (ng, wh, ay, igh,
 * ow, ou, oi, ar, or, er); levels 6 to 10 build two-syllable words from syllable tiles.
 */

export const MAX_DIFFICULTY = 10;

type TileId = `tile-${number}`;

export interface SpellTile {
  readonly id: TileId;
  readonly value: string;
}

export interface GraphemeSpellLevel {
  readonly mode: 'graphemes';
  readonly word: string;
  readonly picture?: EmojiId;
  readonly answers: readonly Grapheme[];
  readonly tiles: readonly SpellTile[];
}

export interface SyllableSpellLevel {
  readonly mode: 'syllables';
  readonly word: string;
  readonly picture?: EmojiId;
  readonly answers: readonly [string, string];
  readonly tiles: readonly SpellTile[];
}

export type SpellMoreWordsLevel = GraphemeSpellLevel | SyllableSpellLevel;

interface GraphemeTier {
  readonly mode: 'graphemes';
  readonly words: readonly GraphemeWordItem[];
  readonly spare: number;
}

interface SyllableTier {
  readonly mode: 'syllables';
  readonly words: readonly SyllableWordItem[];
  readonly spare: number;
}

type Tier = GraphemeTier | SyllableTier;

export const TIERS: readonly Tier[] = [
  { mode: 'graphemes', words: NG_WH_WORDS, spare: 1 },
  { mode: 'graphemes', words: AY_IGH_WORDS, spare: 1 },
  { mode: 'graphemes', words: OW_OU_OI_WORDS, spare: 2 },
  { mode: 'graphemes', words: R_CONTROLLED_WORDS, spare: 2 },
  { mode: 'graphemes', words: ALL_GRAPHEME_WORDS, spare: 2 },
  { mode: 'syllables', words: CLOSED_SYLLABLE_WORDS, spare: 1 },
  { mode: 'syllables', words: R_SYLLABLE_WORDS, spare: 2 },
  { mode: 'syllables', words: [...CLOSED_SYLLABLE_WORDS, ...R_SYLLABLE_WORDS], spare: 2 },
  { mode: 'syllables', words: MIXED_SYLLABLE_WORDS, spare: 3 },
  { mode: 'syllables', words: ALL_SYLLABLE_WORDS, spare: 3 },
];

function pickGraphemeSpares(
  random: ReturnType<typeof createRandom>,
  word: string,
  parts: readonly Grapheme[],
  count: number,
): Grapheme[] {
  const usedCueIds = new Set(parts.map((part) => graphemeCueForWord(part, word, parts).id));
  const pool: Grapheme[] = [
    ...(parts.some(isAnyDigraph) ? ALL_DIGRAPHS : []),
    ...(parts.some(isAnyVowelTeam) ? ALL_VOWEL_TEAMS : []),
    ...(parts.some(isRControlled) ? R_CONTROLLED : []),
    ...ALPHABET,
  ];
  const candidates = pool.filter(
    (tile) =>
      !parts.includes(tile) &&
      parts.every((own) => !sameGraphemeSound(own, tile)) &&
      !usedCueIds.has(graphemeSound(tile).id),
  );

  // Prefer one spare of the same pattern family (e.g. another vowel team or r-controlled pair).
  const sameFamily = candidates.filter(
    (tile) =>
      (parts.some(isAnyDigraph) && isAnyDigraph(tile)) ||
      (parts.some(isAnyVowelTeam) && isAnyVowelTeam(tile)) ||
      (parts.some(isRControlled) && isRControlled(tile)),
  );
  const rest = candidates.filter((tile) => !sameFamily.includes(tile));

  const picked: Grapheme[] = [];
  const takeFrom = (list: readonly Grapheme[], limit: number) => {
    for (const candidate of random.shuffle([...list])) {
      if (picked.length >= limit) break;
      const cueId = graphemeSound(candidate).id;
      if (usedCueIds.has(cueId)) continue;
      usedCueIds.add(cueId);
      picked.push(candidate);
    }
  };

  if (count > 0) takeFrom(sameFamily, 1);
  takeFrom(rest, count);
  takeFrom(sameFamily, count);
  return picked;
}

function shuffleOutOfOrder(
  random: ReturnType<typeof createRandom>,
  answers: readonly string[],
  spares: readonly string[],
): string[] {
  let order = random.shuffle([...answers, ...spares]);
  const positions = order.flatMap((tile, index) => (answers.includes(tile) ? [index] : []));
  const [first, second] = positions;
  const [firstAns, secondAns] = answers;
  if (
    positions.map((index) => order[index]).join('|') === answers.join('|') &&
    first !== undefined &&
    second !== undefined &&
    firstAns !== undefined &&
    secondAns !== undefined
  ) {
    order = order.with(first, secondAns).with(second, firstAns);
  }
  return order;
}

/** Pure: the same seed and difficulty give the same round in every band. */
export function generateLevel(seed: number, difficulty: number, _band: Band): SpellMoreWordsLevel {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`Spell more words has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  const random = createRandom(seed);

  if (tier.mode === 'graphemes') {
    const item = random.pick(tier.words);
    const answers = graphemesOf(item.word);
    const spares = pickGraphemeSpares(random, item.word, answers, tier.spare);
    const order = shuffleOutOfOrder(random, answers, spares);
    return {
      mode: 'graphemes',
      word: item.word,
      ...(item.picture !== undefined ? { picture: item.picture } : {}),
      answers,
      tiles: order.map((value, index): SpellTile => ({ id: `tile-${index}`, value })),
    };
  }

  const item = random.pick(tier.words);
  const own = new Set<string>(item.syllables);
  const sparePool = ALL_SYLLABLE_CHUNKS.filter((chunk) => !own.has(chunk));
  const spares = random.sample(sparePool, tier.spare);
  const order = shuffleOutOfOrder(random, item.syllables, spares);
  return {
    mode: 'syllables',
    word: item.word,
    ...(item.picture !== undefined ? { picture: item.picture } : {}),
    answers: item.syllables,
    tiles: order.map((value, index): SpellTile => ({ id: `tile-${index}`, value })),
  };
}

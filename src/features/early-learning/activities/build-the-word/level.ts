import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { englishText } from '../../../../core/strings/defineStrings.ts';
import { strings as emojiNames } from '../../../../core/strings/shared/emoji.ts';
import { ALPHABET, isLetter, lookAlike, similarSound } from '../../reading/alphabet.ts';
import {
  DIGRAPHS,
  graphemesOf,
  isDigraph,
  isVowelTeam,
  sameGraphemeSound,
  VOWEL_TEAMS,
  type Grapheme,
} from '../../reading/phonics.ts';
import {
  CLEAN_FOUR_LETTER_WORDS,
  FINAL_E_WORDS,
  LONGER_WORDS,
  SHORT_WORDS,
  VOWEL_TEAM_WORDS,
  type BuildWord,
} from './words.ts';

/**
 * Build the word: a picture, empty boxes, one per sound tile, and tiles to put in them. The
 * easiest rounds show each letter faintly in its box, so a child matches shapes while hearing
 * the sounds. Then the guide goes, spare tiles join, digraphs share one tile (sh, ch, th, ck),
 * and band-6-8 finishes with final-e and vowel-team words.
 */

interface Tier {
  /** The words this level may ask. */
  readonly words: readonly BuildWord[];
  /** Each box shows its tile faintly. */
  readonly guide: boolean;
  /** Tiles that belong in no box. */
  readonly spare: number;
  /** Spare tiles look or sound like a tile of the word. */
  readonly similar: boolean;
}

const FOUR_LETTER_WORDS: readonly BuildWord[] = LONGER_WORDS.filter(
  (word) => englishText(emojiNames[word]).length === 4,
);
const FOUR_OR_FIVE_WORDS: readonly BuildWord[] = LONGER_WORDS.filter((word) => {
  const length = englishText(emojiNames[word]).length;
  return length >= 4 && length <= 5;
});
const YOUNG_FOUR_WORDS: readonly BuildWord[] = [...SHORT_WORDS, ...CLEAN_FOUR_LETTER_WORDS];

/** One entry per difficulty, 1 first. */
const TIERS: readonly Tier[] = [
  { words: SHORT_WORDS, guide: true, spare: 0, similar: false },
  { words: SHORT_WORDS, guide: true, spare: 1, similar: false },
  { words: SHORT_WORDS, guide: false, spare: 0, similar: false },
  { words: YOUNG_FOUR_WORDS, guide: false, spare: 1, similar: false },
  { words: FOUR_LETTER_WORDS, guide: false, spare: 1, similar: false },
  { words: FOUR_LETTER_WORDS, guide: false, spare: 2, similar: true },
  { words: FOUR_OR_FIVE_WORDS, guide: false, spare: 2, similar: true },
  { words: LONGER_WORDS, guide: false, spare: 3, similar: true },
  { words: FINAL_E_WORDS, guide: false, spare: 2, similar: true },
  { words: VOWEL_TEAM_WORDS, guide: false, spare: 2, similar: true },
];

export const MAX_DIFFICULTY = TIERS.length;

type TileId = `tile-${number}`;

export interface Tile {
  readonly id: TileId;
  readonly letter: Grapheme;
}

export interface BuildTheWordLevel {
  readonly word: BuildWord;
  /** The word's sound tiles in order: box n takes letters[n]. */
  readonly letters: readonly Grapheme[];
  readonly guide: boolean;
  /** The tiles in screen order: one per box of the word, and the spares. */
  readonly tiles: readonly Tile[];
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`Build the word has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  return tier;
}

export function lettersOfWord(word: BuildWord): Grapheme[] {
  return graphemesOf(englishText(emojiNames[word]));
}

function isNearGrapheme(own: Grapheme, other: Grapheme): boolean {
  if (isLetter(own) && isLetter(other)) return lookAlike(own, other) || similarSound(own, other);
  if (isDigraph(own) && isDigraph(other)) return true;
  if (isVowelTeam(own) && isVowelTeam(other)) return true;
  return false;
}

/**
 * Tiles that can be spare for a word: not in the word, and not a tile that says the same sound as
 * one in it, so k is never spare in cat or duck, and ea is never spare in bee. With `similar`,
 * tiles that look or sound like one in the word come first.
 */
export function spareLetters(letters: readonly Grapheme[], similar: boolean): { near: Grapheme[]; far: Grapheme[] } {
  const pool: readonly Grapheme[] = [
    ...ALPHABET,
    ...(letters.some(isDigraph) ? DIGRAPHS : []),
    ...(letters.some(isVowelTeam) ? VOWEL_TEAMS : []),
  ];
  const allowed = pool.filter(
    (tile) => !letters.includes(tile) && letters.every((own) => !sameGraphemeSound(own, tile)),
  );
  const isNear = (tile: Grapheme) => letters.some((own) => isNearGrapheme(own, tile));
  return similar
    ? { near: allowed.filter(isNear), far: allowed.filter((tile) => !isNear(tile)) }
    : { near: [], far: allowed.filter((tile) => !isNear(tile)) };
}

/** Pure: the same seed and difficulty give the same round in every band. */
export function generateLevel(seed: number, difficulty: number, _band: Band): BuildTheWordLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const word = random.pick(tier.words);
  const letters = lettersOfWord(word);
  const { near, far } = spareLetters(letters, tier.similar);
  const nearCount = Math.min(near.length, tier.spare === 0 ? 0 : tier.spare - 1);
  const spares = [...random.sample(near, nearCount), ...random.sample(far, tier.spare - nearCount)];
  let order = random.shuffle([...letters, ...spares]);
  // Tiles that already spell the word left to right leave nothing to build: swap the word's first
  // two tiles. No word starts with a doubled tile, so the swap always changes the order.
  const ofWord = order.flatMap((tile, index) => (letters.includes(tile) ? [index] : []));
  const [first, second] = ofWord;
  const [firstTile, secondTile] = letters;
  const spelled = ofWord.map((index) => order[index]).join('') === letters.join('');
  if (spelled && first !== undefined && second !== undefined && firstTile && secondTile) {
    order = order.with(first, secondTile).with(second, firstTile);
  }
  const tiles = order.map((letter, index): Tile => ({ id: `tile-${index}`, letter }));
  return { word, letters, guide: tier.guide, tiles };
}

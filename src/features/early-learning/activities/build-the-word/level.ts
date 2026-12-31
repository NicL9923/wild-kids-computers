import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { englishText } from '../../../../core/strings/defineStrings.ts';
import { strings as emojiNames } from '../../../../core/strings/shared/emoji.ts';
import { ALPHABET, isLetter, lookAlike, similarSound } from '../../reading/alphabet.ts';
import {
  DIGRAPHS,
  graphemeCueForWord,
  graphemesOf,
  graphemeSound,
  isDigraph,
  isVowelTeam,
  sameGraphemeSound,
  VOWEL_TEAMS,
  type Grapheme,
} from '../../reading/phonics.ts';
import {
  CLEAN_FOUR_LETTER_WORDS,
  EARLY_SHORT_WORDS,
  FINAL_E_WORDS,
  LONGER_WORDS,
  SHORT_WORDS,
  VOWEL_TEAM_WORDS,
  type BuildWord,
} from './words.ts';

/**
 * Build the word: a picture, empty boxes, one per sound tile, and tiles to put in them. The
 * easiest rounds show each letter faintly in its box using only early phonics steps (1 to 5).
 * Then the guide goes, spare tiles join, digraphs share one tile (sh, ch, th, ck), and band-6-8
 * finishes with final-e and vowel-team words.
 */

interface Tier {
  /** The words this level may ask. */
  readonly words: readonly BuildWord[];
  /** Highest shared phonics step allowed for this tier's words. */
  readonly phonicsStep: number;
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
export const TIERS: readonly Tier[] = [
  { words: EARLY_SHORT_WORDS, phonicsStep: 5, guide: true, spare: 0, similar: false },
  { words: EARLY_SHORT_WORDS, phonicsStep: 5, guide: true, spare: 1, similar: false },
  { words: SHORT_WORDS, phonicsStep: 7, guide: false, spare: 0, similar: false },
  { words: YOUNG_FOUR_WORDS, phonicsStep: 7, guide: false, spare: 1, similar: false },
  { words: FOUR_LETTER_WORDS, phonicsStep: 8, guide: false, spare: 1, similar: false },
  { words: FOUR_LETTER_WORDS, phonicsStep: 8, guide: false, spare: 2, similar: true },
  { words: FOUR_OR_FIVE_WORDS, phonicsStep: 8, guide: false, spare: 2, similar: true },
  { words: LONGER_WORDS, phonicsStep: 8, guide: false, spare: 3, similar: true },
  { words: FINAL_E_WORDS, phonicsStep: 9, guide: false, spare: 2, similar: true },
  { words: VOWEL_TEAM_WORDS, phonicsStep: 10, guide: false, spare: 2, similar: true },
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
export function spareLetters(
  letters: readonly Grapheme[],
  similar: boolean,
  word?: string,
): { near: Grapheme[]; far: Grapheme[] } {
  const pool: readonly Grapheme[] = [
    ...ALPHABET,
    ...(letters.some(isDigraph) ? DIGRAPHS : []),
    ...(letters.some(isVowelTeam) ? VOWEL_TEAMS : []),
  ];
  const wordText = word ?? letters.join('');
  const wordCueIds = new Set(letters.map((own) => graphemeCueForWord(own, wordText, letters).id));
  const allowed = pool.filter(
    (tile) =>
      !letters.includes(tile) &&
      letters.every((own) => !sameGraphemeSound(own, tile)) &&
      !wordCueIds.has(graphemeSound(tile).id),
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
  const { near, far } = spareLetters(letters, tier.similar, englishText(emojiNames[word]));
  const nearCount = Math.min(near.length, tier.spare === 0 ? 0 : tier.spare - 1);
  // Also keep spares distinct from each other by sound (e.g. never pick both k and ck for ship).
  const usedCueIds = new Set(letters.map((own) => graphemeCueForWord(own, englishText(emojiNames[word]), letters).id));
  const pickDistinct = (pool: readonly Grapheme[], count: number): Grapheme[] => {
    const picked: Grapheme[] = [];
    for (const candidate of random.shuffle([...pool])) {
      if (picked.length === count) break;
      const cueId = graphemeSound(candidate).id;
      if (usedCueIds.has(cueId)) continue;
      usedCueIds.add(cueId);
      picked.push(candidate);
    }
    return picked;
  };
  const nearSpares = pickDistinct(near, nearCount);
  const spares = [...nearSpares, ...pickDistinct(far, tier.spare - nearSpares.length)];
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

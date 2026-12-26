import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

/**
 * Pictured words to build from sound tiles. The youngest levels use short vowels and clean blends.
 * Band 6-8 adds digraphs (sh, ch, th, ck) as single sound tiles, then final-e words, then vowel
 * teams (ai, ee, ea, oa, oo). Every word is its emoji's spoken name.
 */
export const SHORT_WORDS = [
  'cat',
  'dog',
  'pig',
  'bed',
  'bus',
  'sun',
  'fox',
  'bat',
  'box',
  'map',
  'van',
  'log',
  'ant',
  'egg',
] as const satisfies readonly EmojiId[];

/** Four-letter words with blends and clean short vowels, added at difficulty 4 for ages 3 to 5. */
export const CLEAN_FOUR_LETTER_WORDS = [
  'frog',
  'crab',
  'drum',
  'milk',
  'nest',
  'tent',
  'hand',
  'sled',
] as const satisfies readonly EmojiId[];

export const LONGER_WORDS = [
  ...CLEAN_FOUR_LETTER_WORDS,
  'fish',
  'duck',
  'ship',
  'bell',
  'lock',
  'shell',
  'truck',
  'socks',
  'chick',
  'sloth',
  'shrimp',
] as const satisfies readonly EmojiId[];

/** Final-e words (long vowel + consonant + silent e), added at difficulty 9 for band-6-8. */
export const FINAL_E_WORDS = [
  'bike',
  'kite',
  'bone',
  'rose',
  'nose',
  'slide',
  'plate',
  'wave',
  'snake',
] as const satisfies readonly EmojiId[];

/** Vowel-team words (ee, ea, oa, ai, oo), added at difficulty 10 for band-6-8. */
export const VOWEL_TEAM_WORDS = [
  'bee',
  'tree',
  'leaf',
  'seal',
  'goat',
  'coat',
  'soap',
  'rain',
  'snail',
  'moon',
  'spoon',
] as const satisfies readonly EmojiId[];

export type BuildWord =
  | (typeof SHORT_WORDS)[number]
  | (typeof LONGER_WORDS)[number]
  | (typeof FINAL_E_WORDS)[number]
  | (typeof VOWEL_TEAM_WORDS)[number];

/** True for words containing a consonant digraph (sh, ch, th) or ck. */
export function hasDigraph(word: BuildWord): boolean {
  return /sh|ch|th|ck/.test(word);
}

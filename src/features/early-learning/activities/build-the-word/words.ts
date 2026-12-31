import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

/**
 * Pictured words to build from sound tiles, ordered by the shared phonics steps in
 * `reading/phonics.ts`. Levels 1 and 2 use early short-vowel words from steps 1 to 5 (no x or
 * doubled consonant endings), level 3 completes all 26 single letters (step 7), level 4 adds
 * clean blends, levels 5 to 8 add digraphs (step 8), level 9 adds final-e words (step 9), and
 * level 10 adds vowel teams (step 10). Every word is its emoji's spoken name.
 */
export const EARLY_SHORT_WORDS = [
  'map',
  'ant',
  'cat',
  'dog',
  'pig',
  'cap',
  'man',
  'sun',
  'bed',
  'bus',
  'bat',
  'van',
  'log',
  'leg',
] as const satisfies readonly EmojiId[];

export const SHORT_WORDS = [...EARLY_SHORT_WORDS, 'fox', 'box', 'egg'] as const satisfies readonly EmojiId[];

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

import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

/**
 * Pictured words with one letter to fill in, spelled the way they sound: short vowels, no silent
 * letters, no soft c or g, no vowel pairs, and no unstressed schwa or reduced vowels. Digraph
 * positions (sh, ch, th, ck) are excluded from gaps in level.ts. Every word is its emoji's spoken
 * name.
 */
/** Early phonics step 1-5 CVC words (no x). */
export const EARLY_SHORT_WORDS = [
  'cat',
  'dog',
  'pig',
  'bed',
  'bus',
  'sun',
  'bat',
  'map',
  'van',
  'log',
] as const satisfies readonly EmojiId[];

export const SHORT_WORDS = [...EARLY_SHORT_WORDS, 'fox', 'box'] as const satisfies readonly EmojiId[];

export const FOUR_LETTER_WORDS = [
  'frog',
  'crab',
  'drum',
  'milk',
  'nest',
  'tent',
  'hand',
  'sled',
  'fish',
  'duck',
  'ship',
  'bell',
  'lock',
] as const satisfies readonly EmojiId[];

export const LONG_WORDS = [
  'shell',
  'truck',
  'socks',
  'chick',
  'sloth',
  'dress',
  'shrimp',
  'rabbit',
  'laptop',
] as const satisfies readonly EmojiId[];

export type MissingLetterWord =
  | (typeof SHORT_WORDS)[number]
  | (typeof FOUR_LETTER_WORDS)[number]
  | (typeof LONG_WORDS)[number];

import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

/**
 * Pictured words to build from letter tiles, each spelled the way it sounds: short vowels, no
 * silent e, no vowel pairs. The longer words add blends (fr, st) and the digraphs sh, ck, ch, and
 * th, which a child in band-6-8 is learning. Every word is its emoji's spoken name.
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

export type BuildWord = (typeof SHORT_WORDS)[number] | (typeof LONGER_WORDS)[number];

/** True for words containing a consonant digraph (sh, ch, th) or ck, where isolated sounds mislead. */
export function hasDigraph(word: BuildWord): boolean {
  return /sh|ch|th|ck/.test(word);
}

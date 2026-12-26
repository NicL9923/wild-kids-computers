import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

/**
 * Pictured words for blending spoken sounds together. Level 1 starts with words that begin with
 * a holdable sound (s, m, v, f, n, l), so young listeners can stretch the word easily.
 */
export const HOLDABLE_START_WORDS = [
  'sun',
  'map',
  'van',
  'fox',
  'milk',
  'nest',
  'log',
] as const satisfies readonly EmojiId[];

export const SHORT_CVC_WORDS = [
  'sun',
  'map',
  'van',
  'fox',
  'log',
  'cat',
  'dog',
  'pig',
  'bed',
  'bus',
  'bat',
  'box',
  'ant',
  'egg',
] as const satisfies readonly EmojiId[];

export const CLEAN_FOUR_WORDS = [
  'frog',
  'crab',
  'drum',
  'milk',
  'nest',
  'tent',
  'hand',
  'sled',
] as const satisfies readonly EmojiId[];

export const DIGRAPH_WORDS = [
  'fish',
  'duck',
  'ship',
  'lock',
  'shell',
  'truck',
  'chick',
  'sloth',
  'shrimp',
] as const satisfies readonly EmojiId[];

export const ADVANCED_WORDS = [
  'bike',
  'kite',
  'bone',
  'rose',
  'nose',
  'slide',
  'plate',
  'wave',
  'snake',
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

export type BlendWord =
  | (typeof HOLDABLE_START_WORDS)[number]
  | (typeof SHORT_CVC_WORDS)[number]
  | (typeof CLEAN_FOUR_WORDS)[number]
  | (typeof DIGRAPH_WORDS)[number]
  | (typeof ADVANCED_WORDS)[number];

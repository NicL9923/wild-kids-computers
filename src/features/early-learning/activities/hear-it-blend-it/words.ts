import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';
import type { Grapheme } from '../../reading/phonics.ts';

/**
 * Pictured words for blending spoken sounds, tapping syllables, and swapping one sound.
 * Level 1 starts with clean 3-sound words that begin with a holdable sound (s, m, v, l) and have
 * no consonant clusters, so young listeners can stretch the word easily.
 */
export const HOLDABLE_START_WORDS = ['sun', 'map', 'van', 'log', 'leg', 'man'] as const satisfies readonly EmojiId[];

export const SHORT_CVC_WORDS = [
  'sun',
  'map',
  'van',
  'log',
  'leg',
  'man',
  'cat',
  'dog',
  'pig',
  'bed',
  'bus',
  'bat',
  'cap',
  'fox',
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

export interface SyllableWord {
  readonly word: EmojiId;
  readonly syllables: 1 | 2 | 3;
}

/** Pictured words with clear, unambiguous syllable counts (1 to 3 beats) for ages 3 to 8. */
export const SYLLABLE_WORDS: readonly SyllableWord[] = [
  // 1 syllable
  { word: 'cat', syllables: 1 },
  { word: 'dog', syllables: 1 },
  { word: 'sun', syllables: 1 },
  { word: 'bus', syllables: 1 },
  { word: 'frog', syllables: 1 },
  { word: 'duck', syllables: 1 },
  // 2 syllables
  { word: 'apple', syllables: 2 },
  { word: 'rabbit', syllables: 2 },
  { word: 'tiger', syllables: 2 },
  { word: 'monkey', syllables: 2 },
  { word: 'carrot', syllables: 2 },
  { word: 'pencil', syllables: 2 },
  // 3 syllables
  { word: 'banana', syllables: 3 },
  { word: 'butterfly', syllables: 3 },
  { word: 'elephant', syllables: 3 },
  { word: 'umbrella', syllables: 3 },
  { word: 'kangaroo', syllables: 3 },
  { word: 'ladybug', syllables: 3 },
];

export interface SoundSwapItem {
  readonly id: string;
  readonly from: EmojiId;
  readonly to: EmojiId;
  readonly oldSound: Grapheme;
  readonly newSound: Grapheme;
}

/** Minimal pairs that differ by exactly one spoken sound, all with clear Fluent Emoji pictures. */
export const SOUND_SWAP_ITEMS: readonly SoundSwapItem[] = [
  { id: 'cat-bat', from: 'cat', to: 'bat', oldSound: 'c', newSound: 'b' },
  { id: 'bat-cat', from: 'bat', to: 'cat', oldSound: 'b', newSound: 'c' },
  { id: 'cat-cap', from: 'cat', to: 'cap', oldSound: 't', newSound: 'p' },
  { id: 'cap-cat', from: 'cap', to: 'cat', oldSound: 'p', newSound: 't' },
  { id: 'cap-map', from: 'cap', to: 'map', oldSound: 'c', newSound: 'm' },
  { id: 'map-cap', from: 'map', to: 'cap', oldSound: 'm', newSound: 'c' },
  { id: 'map-man', from: 'map', to: 'man', oldSound: 'p', newSound: 'n' },
  { id: 'man-map', from: 'man', to: 'map', oldSound: 'n', newSound: 'p' },
  { id: 'van-man', from: 'van', to: 'man', oldSound: 'v', newSound: 'm' },
  { id: 'man-van', from: 'man', to: 'van', oldSound: 'm', newSound: 'v' },
  { id: 'dog-log', from: 'dog', to: 'log', oldSound: 'd', newSound: 'l' },
  { id: 'log-dog', from: 'log', to: 'dog', oldSound: 'l', newSound: 'd' },
  { id: 'log-leg', from: 'log', to: 'leg', oldSound: 'o', newSound: 'e' },
  { id: 'leg-log', from: 'leg', to: 'log', oldSound: 'e', newSound: 'o' },
  { id: 'box-fox', from: 'box', to: 'fox', oldSound: 'b', newSound: 'f' },
  { id: 'fox-box', from: 'fox', to: 'box', oldSound: 'f', newSound: 'b' },
  { id: 'lock-rock', from: 'lock', to: 'rock', oldSound: 'l', newSound: 'r' },
  { id: 'rock-lock', from: 'rock', to: 'lock', oldSound: 'r', newSound: 'l' },
  { id: 'bell-shell', from: 'bell', to: 'shell', oldSound: 'b', newSound: 'sh' },
  { id: 'shell-bell', from: 'shell', to: 'bell', oldSound: 'sh', newSound: 'b' },
  { id: 'coat-goat', from: 'coat', to: 'goat', oldSound: 'c', newSound: 'g' },
  { id: 'goat-coat', from: 'goat', to: 'coat', oldSound: 'g', newSound: 'c' },
  { id: 'rose-nose', from: 'rose', to: 'nose', oldSound: 'r', newSound: 'n' },
  { id: 'nose-rose', from: 'nose', to: 'rose', oldSound: 'n', newSound: 'r' },
];

const EXTRA_SWAP_DISTRACTORS: readonly EmojiId[] = ['sun', 'pig', 'bed', 'bus', 'fish', 'duck', 'ship', 'frog'];

export const SWAP_DISTRACTOR_POOL: readonly EmojiId[] = [
  ...new Set<EmojiId>([...SOUND_SWAP_ITEMS.map((item) => item.to), ...EXTRA_SWAP_DISTRACTORS]),
];

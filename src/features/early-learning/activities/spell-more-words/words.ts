import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

/**
 * Word lists for Spell more words:
 * - Levels 1 to 5: single-syllable words teaching the 10 extended graphemes from shared phonics
 *   steps 11 to 13 (`ng, wh, ay, igh, ow, ou, oi, ar, or, er`), strictly verified by step.
 * - Levels 6 to 10: two-syllable words built from syllable tiles (closed VCCV, r-controlled, and
 *   open-syllable patterns).
 */

export interface GraphemeWordItem {
  readonly word: string;
  readonly phonicsStep: number;
  readonly picture?: EmojiId;
}

export const NG_WH_WORDS: readonly GraphemeWordItem[] = [
  { word: 'ring', phonicsStep: 11 },
  { word: 'king', phonicsStep: 11, picture: 'crown' },
  { word: 'sing', phonicsStep: 11, picture: 'music-note' },
  { word: 'wing', phonicsStep: 11, picture: 'feather' },
  { word: 'song', phonicsStep: 11, picture: 'microphone' },
  { word: 'long', phonicsStep: 11, picture: 'ruler' },
  { word: 'whale', phonicsStep: 11, picture: 'whale' },
  { word: 'wheel', phonicsStep: 11, picture: 'wheel' },
  { word: 'whip', phonicsStep: 11 },
  { word: 'wheat', phonicsStep: 11 },
  { word: 'white', phonicsStep: 11 },
  { word: 'whisk', phonicsStep: 11 },
];

export const AY_IGH_WORDS: readonly GraphemeWordItem[] = [
  { word: 'day', phonicsStep: 11, picture: 'sun' },
  { word: 'play', phonicsStep: 11 },
  { word: 'tray', phonicsStep: 11 },
  { word: 'stay', phonicsStep: 11 },
  { word: 'hay', phonicsStep: 11 },
  { word: 'gray', phonicsStep: 11 },
  { word: 'high', phonicsStep: 11 },
  { word: 'light', phonicsStep: 11, picture: 'light-bulb' },
  { word: 'night', phonicsStep: 11, picture: 'full-moon' },
  { word: 'right', phonicsStep: 11 },
  { word: 'bright', phonicsStep: 11, picture: 'sparkles' },
  { word: 'flight', phonicsStep: 11, picture: 'airplane' },
];

export const OW_OU_OI_WORDS: readonly GraphemeWordItem[] = [
  { word: 'cow', phonicsStep: 12, picture: 'cow' },
  { word: 'owl', phonicsStep: 12, picture: 'owl' },
  { word: 'snow', phonicsStep: 12, picture: 'snow' },
  { word: 'crow', phonicsStep: 12 },
  { word: 'grow', phonicsStep: 12, picture: 'seedling' },
  { word: 'cloud', phonicsStep: 12, picture: 'cloud' },
  { word: 'mouth', phonicsStep: 12, picture: 'mouth' },
  { word: 'round', phonicsStep: 12 },
  { word: 'sound', phonicsStep: 12, picture: 'speaker' },
  { word: 'coin', phonicsStep: 12 },
  { word: 'boil', phonicsStep: 12 },
  { word: 'soil', phonicsStep: 12 },
];

export const R_CONTROLLED_WORDS: readonly GraphemeWordItem[] = [
  { word: 'car', phonicsStep: 13, picture: 'car' },
  { word: 'star', phonicsStep: 13, picture: 'star' },
  { word: 'barn', phonicsStep: 13 },
  { word: 'farm', phonicsStep: 13, picture: 'tractor' },
  { word: 'park', phonicsStep: 13, picture: 'park' },
  { word: 'shark', phonicsStep: 13, picture: 'shark' },
  { word: 'corn', phonicsStep: 13, picture: 'corn' },
  { word: 'fork', phonicsStep: 13 },
  { word: 'storm', phonicsStep: 13, picture: 'storm' },
  { word: 'horn', phonicsStep: 13, picture: 'trumpet' },
  { word: 'fern', phonicsStep: 13, picture: 'leaf' },
  { word: 'herd', phonicsStep: 13 },
];

export const ALL_GRAPHEME_WORDS: readonly GraphemeWordItem[] = [
  ...NG_WH_WORDS,
  ...AY_IGH_WORDS,
  ...OW_OU_OI_WORDS,
  ...R_CONTROLLED_WORDS,
];

export interface SyllableWordItem {
  readonly word: string;
  readonly syllables: readonly [string, string];
  readonly picture?: EmojiId;
}

export const CLOSED_SYLLABLE_WORDS: readonly SyllableWordItem[] = [
  { word: 'rabbit', syllables: ['rab', 'bit'], picture: 'rabbit' },
  { word: 'laptop', syllables: ['lap', 'top'], picture: 'laptop' },
  { word: 'basket', syllables: ['bas', 'ket'], picture: 'basket' },
  { word: 'cactus', syllables: ['cac', 'tus'], picture: 'cactus' },
  { word: 'magnet', syllables: ['mag', 'net'], picture: 'magnet' },
  { word: 'pencil', syllables: ['pen', 'cil'], picture: 'pencil' },
  { word: 'picnic', syllables: ['pic', 'nic'] },
  { word: 'napkin', syllables: ['nap', 'kin'] },
  { word: 'sunset', syllables: ['sun', 'set'] },
  { word: 'muffin', syllables: ['muf', 'fin'] },
  { word: 'kitten', syllables: ['kit', 'ten'], picture: 'cat' },
  { word: 'puppy', syllables: ['pup', 'py'], picture: 'dog' },
];

export const R_SYLLABLE_WORDS: readonly SyllableWordItem[] = [
  { word: 'garden', syllables: ['gar', 'den'], picture: 'seedling' },
  { word: 'winter', syllables: ['win', 'ter'], picture: 'snowflake' },
  { word: 'summer', syllables: ['sum', 'mer'], picture: 'sun' },
  { word: 'hammer', syllables: ['ham', 'mer'], picture: 'hammer' },
  { word: 'ladder', syllables: ['lad', 'der'], picture: 'ladder' },
  { word: 'farmer', syllables: ['farm', 'er'], picture: 'farmer' },
  { word: 'otter', syllables: ['ot', 'ter'], picture: 'otter' },
  { word: 'carpet', syllables: ['car', 'pet'] },
  { word: 'market', syllables: ['mar', 'ket'], picture: 'store' },
  { word: 'forest', syllables: ['for', 'est'], picture: 'pine-tree' },
  { word: 'doctor', syllables: ['doc', 'tor'], picture: 'doctor' },
  { word: 'river', syllables: ['riv', 'er'], picture: 'wave' },
];

export const MIXED_SYLLABLE_WORDS: readonly SyllableWordItem[] = [
  { word: 'rocket', syllables: ['rock', 'et'], picture: 'rocket' },
  { word: 'dolphin', syllables: ['dol', 'phin'], picture: 'dolphin' },
  { word: 'penguin', syllables: ['pen', 'guin'], picture: 'penguin' },
  { word: 'spider', syllables: ['spi', 'der'], picture: 'spider' },
  { word: 'tiger', syllables: ['ti', 'ger'], picture: 'tiger' },
  { word: 'lemon', syllables: ['lem', 'on'], picture: 'lemon' },
  { word: 'panda', syllables: ['pan', 'da'], picture: 'panda' },
  { word: 'robin', syllables: ['rob', 'in'], picture: 'bird' },
  { word: 'cabin', syllables: ['cab', 'in'], picture: 'house' },
  { word: 'baker', syllables: ['bak', 'er'], picture: 'bread' },
  { word: 'blanket', syllables: ['blank', 'et'] },
  { word: 'pumpkin', syllables: ['pump', 'kin'] },
];

export const ALL_SYLLABLE_WORDS: readonly SyllableWordItem[] = [
  ...CLOSED_SYLLABLE_WORDS,
  ...R_SYLLABLE_WORDS,
  ...MIXED_SYLLABLE_WORDS,
];

export const ALL_SYLLABLE_CHUNKS: readonly string[] = [
  ...new Set(ALL_SYLLABLE_WORDS.flatMap((item) => item.syllables)),
];

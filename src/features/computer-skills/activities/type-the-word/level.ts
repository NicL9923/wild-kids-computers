import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';
import { isLetter } from '../../shared/keyboardLayout.ts';

/**
 * Type the word:
 * - Levels 1-5: a picture and its pale word, one word at a time, fading keyboard help from key to row.
 * - Level 6 (band-6-8 top): dictation with picture and voice, with NO pale letters shown (`blind: true`).
 * - Level 7 (band-9-12): hear-only word dictation with no picture or text shown (`audioOnly: true`).
 * - Level 8 (band-9-12 top): hear-only short sentence dictation with no text shown (`sentence: true`).
 */

/** How the keyboard picture helps: light the next key, tint its row, or show nothing. */
type WordHelp = 'key' | 'row' | 'none';

/** Three-letter words a child of six can sound out: one short vowel between two consonants. */
export const SHORT_WORDS = [
  'cat',
  'dog',
  'pig',
  'fox',
  'bat',
  'bus',
  'van',
  'bed',
  'cap',
  'map',
  'sun',
  'log',
  'leg',
  'box',
] as const satisfies readonly EmojiId[];

/** Four-letter words with a short vowel and a blend or a common pair such as "sh" or "ck". */
export const LONG_WORDS = [
  'frog',
  'crab',
  'duck',
  'fish',
  'nest',
  'tent',
  'drum',
  'sled',
  'hand',
  'milk',
  'plug',
  'bell',
  'lock',
  'ship',
] as const satisfies readonly EmojiId[];

/** Hear-only dictation words for ages 9 to 12 (no picture or text shown). */
export const DICTATION_WORDS = [
  'rain',
  'train',
  'boat',
  'barn',
  'cloud',
  'snow',
  'wheel',
  'light',
  'night',
  'garden',
  'basket',
  'winter',
  'summer',
  'river',
  'market',
  'forest',
] as const;

/** Short lowercase sentences for hear-only sentence dictation (letters, spaces, and period). */
export const DICTATION_SENTENCES = [
  { id: 'sent-red-fox', text: 'the red fox ran.' },
  { id: 'sent-frog-log', text: 'a frog sat on a log.' },
  { id: 'sent-sun-warm', text: 'the sun is warm.' },
  { id: 'sent-park-walk', text: 'we went to the park.' },
  { id: 'sent-rain-roof', text: 'rain fell on the roof.' },
  { id: 'sent-dog-hole', text: 'the dog dug a hole.' },
  { id: 'sent-bird-tree', text: 'birds sing in the tree.' },
  { id: 'sent-blue-bike', text: 'she rode her blue bike.' },
] as const;

export type PictureWordId = (typeof SHORT_WORDS)[number] | (typeof LONG_WORDS)[number];
export type DictationWordId = (typeof DICTATION_WORDS)[number];
export type DictationSentenceId = (typeof DICTATION_SENTENCES)[number]['id'];

type WordPool = 'short' | 'mixed' | 'long' | 'dictation' | 'sentences';

export interface Step {
  readonly count: number;
  readonly pool: WordPool;
  readonly help: WordHelp;
  /** When true, untyped slots stay blank instead of showing pale letters (true dictation). */
  readonly blind: boolean;
  /** When true, no picture is shown; only a speaker button plays the word or sentence. */
  readonly audioOnly: boolean;
}

/** One entry per difficulty, 1 first. Band 6-8 uses 1..6; band 9-12 uses 5..8. */
export const STEPS: readonly Step[] = [
  { count: 2, pool: 'short', help: 'key', blind: false, audioOnly: false },
  { count: 3, pool: 'short', help: 'key', blind: false, audioOnly: false },
  { count: 3, pool: 'mixed', help: 'key', blind: false, audioOnly: false },
  { count: 3, pool: 'mixed', help: 'row', blind: false, audioOnly: false },
  { count: 3, pool: 'long', help: 'row', blind: false, audioOnly: false },
  { count: 4, pool: 'long', help: 'none', blind: true, audioOnly: false },
  { count: 3, pool: 'dictation', help: 'none', blind: true, audioOnly: true },
  { count: 2, pool: 'sentences', help: 'none', blind: true, audioOnly: true },
];

export const MAX_YOUNG_DIFFICULTY = 6;
export const MAX_WORD_DIFFICULTY = STEPS.length;

/** The pause after a word is typed, so the child sees and hears it whole before the next one. */
export const NEXT_WORD_MS = 1100;

export interface TypeWordItem {
  /** Identifier for the prompt (`EmojiId`, dictation word, or sentence id). */
  readonly id: string;
  /** Present when the prompt has an emoji picture; omitted for hear-only dictation. */
  readonly picture?: PictureWordId;
  /** Characters to type in order (lowercase letters, plus space and period on sentences). */
  readonly letters: readonly string[];
  /** True when the item is a full dictated sentence. */
  readonly isSentence: boolean;
}

export interface TypeWordLevel {
  /** The words or sentences to type, in order. None repeats within a round. */
  readonly words: readonly TypeWordItem[];
  readonly help: WordHelp;
  readonly blind: boolean;
  readonly audioOnly: boolean;
  readonly mode: 'copy' | 'dictation-word' | 'dictation-sentence';
}

const PICTURE_POOLS: Readonly<Record<'short' | 'mixed' | 'long', readonly PictureWordId[]>> = {
  short: SHORT_WORDS,
  mixed: [...SHORT_WORDS, ...LONG_WORDS],
  long: LONG_WORDS,
};

function stepFor(difficulty: number): Step {
  const step = STEPS[difficulty - 1];
  if (!Number.isInteger(difficulty) || step === undefined) {
    throw new RangeError(
      `Type the word has difficulty 1 to ${String(MAX_WORD_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  }
  return step;
}

/** The letters of a plain word. Throws on anything other than plain lowercase letters. */
export function lettersOf(word: string): string[] {
  const letters = Array.from(word);
  if (!letters.every(isLetter)) throw new RangeError(`"${word}" is not plain lower-case letters.`);
  return letters;
}

function charsOfSentence(text: string): string[] {
  const chars = Array.from(text);
  if (!chars.every((char) => isLetter(char) || char === ' ' || char === '.')) {
    throw new RangeError(`"${text}" has an unsupported sentence dictation character.`);
  }
  return chars;
}

/** Pure: the same seed and difficulty give the same words. The band does not change them. */
export function generateLevel(seed: number, difficulty: number, _band: Band): TypeWordLevel {
  const step = stepFor(difficulty);
  const random = createRandom(seed);

  if (step.pool === 'sentences') {
    const picked = random.sample(DICTATION_SENTENCES, step.count);
    return {
      words: picked.map((sentence) => ({
        id: sentence.id,
        letters: charsOfSentence(sentence.text),
        isSentence: true,
      })),
      help: step.help,
      blind: step.blind,
      audioOnly: step.audioOnly,
      mode: 'dictation-sentence',
    };
  }

  if (step.pool === 'dictation') {
    const picked = random.sample(DICTATION_WORDS, step.count);
    return {
      words: picked.map((word) => ({
        id: word,
        letters: lettersOf(word),
        isSentence: false,
      })),
      help: step.help,
      blind: step.blind,
      audioOnly: step.audioOnly,
      mode: 'dictation-word',
    };
  }

  const words = random.sample(PICTURE_POOLS[step.pool], step.count);
  return {
    words: words.map((id) => ({
      id,
      picture: id,
      letters: lettersOf(id),
      isSentence: false,
    })),
    help: step.help,
    blind: step.blind,
    audioOnly: step.audioOnly,
    mode: step.blind ? 'dictation-word' : 'copy',
  };
}

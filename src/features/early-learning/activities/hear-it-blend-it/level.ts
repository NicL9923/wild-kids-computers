import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { englishText } from '../../../../core/strings/defineStrings.ts';
import { strings as emojiNames, type EmojiId } from '../../../../core/strings/shared/emoji.ts';
import { chooseWithAnswer } from '../../reading/choices.ts';
import { soundsOfWord, type Grapheme } from '../../reading/phonics.ts';
import {
  ADVANCED_WORDS,
  CLEAN_FOUR_WORDS,
  DIGRAPH_WORDS,
  HOLDABLE_START_WORDS,
  SHORT_CVC_WORDS,
  SOUND_SWAP_ITEMS,
  SWAP_DISTRACTOR_POOL,
  SYLLABLE_WORDS,
  type BlendWord,
} from './words.ts';

/**
 * Hear it, blend it: spoken phonemic awareness with zero reading required.
 * - Levels 1 & 2: blend 3 spoken sounds (starting with holdable sounds and no clusters).
 * - Level 3: tap once for each syllable beat in a pictured word (1 to 3 beats).
 * - Level 4: change one spoken sound in a word ("cat" becomes "bat") and pick the new picture.
 * - Levels 5 & 6: blend 4-sound clusters, digraphs, final-e, and vowel-team words.
 */

export const MAX_DIFFICULTY = 6;
export const MAX_SYLLABLE_TAPS = 4;

export interface BlendLevel {
  readonly mode: 'blend';
  readonly answer: BlendWord;
  /** Number of spoken sounds in the answer word, matching the dots shown on screen. */
  readonly soundCount: number;
  /** The pictured words to choose from, in screen order. */
  readonly choices: readonly BlendWord[];
}

export interface SyllableLevel {
  readonly mode: 'syllables';
  readonly word: EmojiId;
  readonly syllables: 1 | 2 | 3;
}

export interface SwapLevel {
  readonly mode: 'swap';
  readonly swapId: string;
  readonly from: EmojiId;
  readonly answer: EmojiId;
  readonly oldSound: Grapheme;
  readonly newSound: Grapheme;
  readonly choices: readonly EmojiId[];
}

export type HearItBlendItLevel = BlendLevel | SyllableLevel | SwapLevel;

interface BlendTier {
  readonly words: readonly BlendWord[];
  readonly pool: readonly BlendWord[];
  readonly phonicsStep: number;
  readonly choices: number;
  readonly close: number;
}

const UNIQUE_HOLDABLE_AND_SHORT: readonly BlendWord[] = [...new Set([...HOLDABLE_START_WORDS, ...SHORT_CVC_WORDS])];
const UNIQUE_DIGRAPH_AND_FOUR: readonly BlendWord[] = [...new Set([...CLEAN_FOUR_WORDS, ...DIGRAPH_WORDS])];
const UNIQUE_DIGRAPH_POOL: readonly BlendWord[] = [
  ...new Set([...DIGRAPH_WORDS, ...CLEAN_FOUR_WORDS, ...SHORT_CVC_WORDS]),
];
const UNIQUE_ADVANCED_POOL: readonly BlendWord[] = [...new Set([...ADVANCED_WORDS, ...DIGRAPH_WORDS])];

export const BLEND_TIERS: Readonly<Record<1 | 2 | 5 | 6, BlendTier>> = {
  1: { words: HOLDABLE_START_WORDS, pool: HOLDABLE_START_WORDS, phonicsStep: 5, choices: 2, close: 0 },
  2: { words: SHORT_CVC_WORDS, pool: UNIQUE_HOLDABLE_AND_SHORT, phonicsStep: 7, choices: 3, close: 1 },
  5: { words: UNIQUE_DIGRAPH_AND_FOUR, pool: UNIQUE_DIGRAPH_POOL, phonicsStep: 8, choices: 4, close: 1 },
  6: { words: ADVANCED_WORDS, pool: UNIQUE_ADVANCED_POOL, phonicsStep: 10, choices: 4, close: 2 },
};

function soundIdsOf(word: EmojiId): string[] {
  return soundsOfWord(englishText(emojiNames[word])).map((handle) => handle.id);
}

/** True if two different words have the exact same phoneme sequence (which would make two answers). */
export function sameSpokenWord(a: EmojiId, b: EmojiId): boolean {
  return a !== b && soundIdsOf(a).join('|') === soundIdsOf(b).join('|');
}

/** True if two different words share a first or last sound, making a harder distractor. */
export function sharesEdgeSound(a: EmojiId, b: EmojiId): boolean {
  if (a === b) return false;
  const sa = soundIdsOf(a);
  const sb = soundIdsOf(b);
  return sa[0] === sb[0] || sa.at(-1) === sb.at(-1);
}

export function levelQuestionKey(level: HearItBlendItLevel): string {
  switch (level.mode) {
    case 'blend':
      return `blend-${level.answer}`;
    case 'syllables':
      return `syllables-${level.word}`;
    case 'swap':
      return `swap-${level.swapId}`;
  }
}

/** Pure: the same seed and difficulty give the same round in every band. */
export function generateLevel(seed: number, difficulty: number, _band: Band): HearItBlendItLevel {
  if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > MAX_DIFFICULTY) {
    throw new RangeError(`Hear it, blend it has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  const random = createRandom(seed);

  if (difficulty === 3) {
    const picked = random.pick(SYLLABLE_WORDS);
    return { mode: 'syllables', word: picked.word, syllables: picked.syllables };
  }

  if (difficulty === 4) {
    const item = random.pick(SOUND_SWAP_ITEMS);
    const pool = SWAP_DISTRACTOR_POOL.filter((word) => word !== item.from);
    const choices = chooseWithAnswer(random, item.to, {
      pool,
      total: 3,
      clashes: sameSpokenWord,
      confusable: sharesEdgeSound,
      similar: 1,
    });
    return {
      mode: 'swap',
      swapId: item.id,
      from: item.from,
      answer: item.to,
      oldSound: item.oldSound,
      newSound: item.newSound,
      choices,
    };
  }

  const tier =
    difficulty === 1
      ? BLEND_TIERS[1]
      : difficulty === 2
        ? BLEND_TIERS[2]
        : difficulty === 5
          ? BLEND_TIERS[5]
          : BLEND_TIERS[6];
  const answer = random.pick(tier.words);
  const choices = chooseWithAnswer(random, answer, {
    pool: tier.pool,
    total: tier.choices,
    clashes: sameSpokenWord,
    confusable: sharesEdgeSound,
    similar: tier.close,
  });
  return {
    mode: 'blend',
    answer,
    soundCount: soundsOfWord(englishText(emojiNames[answer])).length,
    choices,
  };
}

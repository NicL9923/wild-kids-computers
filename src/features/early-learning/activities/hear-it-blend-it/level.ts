import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { englishText } from '../../../../core/strings/defineStrings.ts';
import { strings as emojiNames } from '../../../../core/strings/shared/emoji.ts';
import { chooseWithAnswer } from '../../reading/choices.ts';
import { soundsOfWord } from '../../reading/phonics.ts';
import {
  ADVANCED_WORDS,
  CLEAN_FOUR_WORDS,
  DIGRAPH_WORDS,
  HOLDABLE_START_WORDS,
  SHORT_CVC_WORDS,
  type BlendWord,
} from './words.ts';

/**
 * Hear it, blend it: the voice says a word's sounds with pauses between them while dots light up.
 * The child picks the picture that matches the blended word. Level 1 uses words starting with
 * holdable sounds; later levels mix in pictures that share a first or last sound.
 */

interface Tier {
  readonly words: readonly BlendWord[];
  readonly pool: readonly BlendWord[];
  readonly choices: number;
  readonly close: number;
}

const UNIQUE_SHORT_AND_FOUR: readonly BlendWord[] = [...new Set([...SHORT_CVC_WORDS, ...CLEAN_FOUR_WORDS])];
const UNIQUE_HOLDABLE_AND_SHORT: readonly BlendWord[] = [...new Set([...HOLDABLE_START_WORDS, ...SHORT_CVC_WORDS])];
const UNIQUE_DIGRAPH_POOL: readonly BlendWord[] = [
  ...new Set([...DIGRAPH_WORDS, ...CLEAN_FOUR_WORDS, ...SHORT_CVC_WORDS]),
];
const UNIQUE_ADVANCED_POOL: readonly BlendWord[] = [...new Set([...ADVANCED_WORDS, ...DIGRAPH_WORDS])];

/** One entry per difficulty, 1 first. */
const TIERS: readonly Tier[] = [
  { words: HOLDABLE_START_WORDS, pool: HOLDABLE_START_WORDS, choices: 2, close: 0 },
  { words: HOLDABLE_START_WORDS, pool: UNIQUE_HOLDABLE_AND_SHORT, choices: 3, close: 0 },
  { words: SHORT_CVC_WORDS, pool: SHORT_CVC_WORDS, choices: 3, close: 1 },
  { words: UNIQUE_SHORT_AND_FOUR, pool: UNIQUE_SHORT_AND_FOUR, choices: 4, close: 1 },
  { words: DIGRAPH_WORDS, pool: UNIQUE_DIGRAPH_POOL, choices: 4, close: 1 },
  { words: ADVANCED_WORDS, pool: UNIQUE_ADVANCED_POOL, choices: 4, close: 2 },
];

export const MAX_DIFFICULTY = TIERS.length;

export interface HearItBlendItLevel {
  readonly answer: BlendWord;
  /** Number of spoken sounds in the answer word, matching the dots shown on screen. */
  readonly soundCount: number;
  /** The pictured words to choose from, in screen order. */
  readonly choices: readonly BlendWord[];
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`Hear it, blend it has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  return tier;
}

function soundIdsOf(word: BlendWord): string[] {
  return soundsOfWord(englishText(emojiNames[word])).map((handle) => handle.id);
}

/** True if two different words have the exact same phoneme sequence (which would make two answers). */
export function sameSpokenWord(a: BlendWord, b: BlendWord): boolean {
  return a !== b && soundIdsOf(a).join('|') === soundIdsOf(b).join('|');
}

/** True if two different words share a first or last sound, making a harder distractor. */
export function sharesEdgeSound(a: BlendWord, b: BlendWord): boolean {
  if (a === b) return false;
  const sa = soundIdsOf(a);
  const sb = soundIdsOf(b);
  return sa[0] === sb[0] || sa.at(-1) === sb.at(-1);
}

/** Pure: the same seed and difficulty give the same round in every band. */
export function generateLevel(seed: number, difficulty: number, _band: Band): HearItBlendItLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const answer = random.pick(tier.words);
  const choices = chooseWithAnswer(random, answer, {
    pool: tier.pool,
    total: tier.choices,
    clashes: sameSpokenWord,
    confusable: sharesEdgeSound,
    similar: tier.close,
  });
  return {
    answer,
    soundCount: soundsOfWord(englishText(emojiNames[answer])).length,
    choices,
  };
}

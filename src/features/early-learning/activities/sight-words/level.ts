import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { chooseWithAnswer } from '../../reading/choices.ts';
import {
  ALL_WORDS,
  FIRST_HEART_WORDS,
  FIRST_OPEN_AND_LONG,
  FIRST_SHORT_VOWEL,
  FIRST_TEAMS_AND_E,
  HOMOPHONES,
  LATER_REGULAR_AND_OPEN,
  NEXT_DIGRAPH_AND_E,
  NEXT_SHORT_VOWEL,
  NEXT_TEAMS_AND_HEART,
  type SightWord,
} from './words.ts';

/**
 * Sight words: the child hears a word and finds it written among a few. Difficulty steps through
 * phonics patterns in order: regular short-vowel words first (level 1), then open syllables and
 * long vowels, then digraphs, final-e, and vowel teams, then tricky heart words and later lists,
 * while adding choices and look-alike distractors.
 */

interface Tier {
  readonly choices: number;
  readonly words: readonly SightWord[];
  /** How many wrong words look like the answer. */
  readonly similar: number;
}

const STEP1: readonly SightWord[] = [...FIRST_SHORT_VOWEL];
const STEP2: readonly SightWord[] = [...STEP1, ...FIRST_OPEN_AND_LONG, ...NEXT_SHORT_VOWEL];
const STEP3: readonly SightWord[] = [...STEP2, ...FIRST_TEAMS_AND_E, ...NEXT_DIGRAPH_AND_E];
const STEP4: readonly SightWord[] = [...STEP3, ...FIRST_HEART_WORDS, ...NEXT_TEAMS_AND_HEART];
const STEP5: readonly SightWord[] = [...STEP4, ...LATER_REGULAR_AND_OPEN];

/** One entry per difficulty, 1 first. */
const TIERS: readonly Tier[] = [
  { choices: 3, words: STEP1, similar: 0 },
  { choices: 3, words: STEP2, similar: 0 },
  { choices: 4, words: STEP3, similar: 0 },
  { choices: 4, words: STEP4, similar: 1 },
  { choices: 4, words: STEP5, similar: 1 },
  { choices: 5, words: ALL_WORDS, similar: 1 },
  { choices: 5, words: ALL_WORDS, similar: 2 },
  { choices: 6, words: ALL_WORDS, similar: 2 },
];

export const MAX_DIFFICULTY = TIERS.length;

export interface SightWordsLevel {
  readonly answer: SightWord;
  /** The words to pick from, in screen order. */
  readonly choices: readonly SightWord[];
}

/** Two different words that sound the same. */
export function soundAlike(a: SightWord, b: SightWord): boolean {
  return a !== b && HOMOPHONES.some((group) => group.includes(a) && group.includes(b));
}

const sortLetters = (word: string) => word.toLowerCase().split('').toSorted().join('');
/** Each word's letters in order, sorted once: a missed word is searched for over thousands of levels. */
const SORTED: ReadonlyMap<SightWord, string> = new Map(ALL_WORDS.map((word) => [word, sortLetters(word)]));

/** Two different words a beginning reader mixes up: the same first letter, or the same letters. */
export function lookAlike(a: SightWord, b: SightWord): boolean {
  if (a === b) return false;
  return a.charAt(0).toLowerCase() === b.charAt(0).toLowerCase() || SORTED.get(a) === SORTED.get(b);
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`Sight words has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  return tier;
}

/** Pure: the same seed and difficulty give the same round in every band. */
export function generateLevel(seed: number, difficulty: number, _band: Band): SightWordsLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const answer = random.pick(tier.words);
  const choices = chooseWithAnswer(random, answer, {
    pool: tier.words,
    total: tier.choices,
    clashes: soundAlike,
    confusable: lookAlike,
    similar: tier.similar,
  });
  return { answer, choices };
}

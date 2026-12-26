import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { strings as emojiNames } from '../../../../core/strings/shared/emoji.ts';
import {
  ALPHABET,
  lettersOf,
  lookAlike,
  sameSound,
  similarSound,
  VOWELS,
  type Letter,
} from '../../reading/alphabet.ts';
import { chooseWithAnswer } from '../../reading/choices.ts';
import { FOUR_LETTER_WORDS, LONG_WORDS, SHORT_WORDS, type MissingLetterWord } from './words.ts';

/**
 * Missing letter: a picture, its word with one letter gone, and letters to fill the gap. The
 * first rounds take the first letter of a three-letter word, then the last, then the vowel in
 * the middle, which is hardest to hear. Then words grow, and the wrong letters come to look or
 * sound like the right one.
 */

type Gap = 'first' | 'last' | 'middle' | 'any';

interface Tier {
  readonly words: readonly MissingLetterWord[];
  readonly gap: Gap;
  readonly choices: number;
  /** How many wrong letters look or sound like the answer. */
  readonly similar: number;
}

/** One entry per difficulty, 1 first. */
const TIERS: readonly Tier[] = [
  { words: SHORT_WORDS, gap: 'first', choices: 3, similar: 0 },
  { words: SHORT_WORDS, gap: 'last', choices: 3, similar: 0 },
  { words: SHORT_WORDS, gap: 'middle', choices: 3, similar: 0 },
  { words: SHORT_WORDS, gap: 'any', choices: 4, similar: 0 },
  { words: FOUR_LETTER_WORDS, gap: 'any', choices: 4, similar: 0 },
  { words: FOUR_LETTER_WORDS, gap: 'any', choices: 4, similar: 1 },
  { words: LONG_WORDS, gap: 'any', choices: 5, similar: 1 },
  { words: LONG_WORDS, gap: 'any', choices: 5, similar: 2 },
];

export const MAX_DIFFICULTY = TIERS.length;

export interface MissingLetterLevel {
  readonly word: MissingLetterWord;
  readonly letters: readonly Letter[];
  /** The index of the letter left out. */
  readonly gap: number;
  /** The letter left out. */
  readonly answer: Letter;
  /** The letters to pick from, in screen order. */
  readonly choices: readonly Letter[];
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`Missing letter has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  return tier;
}

const DIGRAPHS = new Set(['sh', 'ch', 'th', 'ck']);

/** Reduced or unstressed vowel positions inside specific words that sound unclear in isolation. */
const REDUCED_VOWEL_INDICES: Readonly<Record<string, readonly number[]>> = {
  rabbit: [4],
};

/** Indexes that belong to a consonant digraph (sh, ch, th, ck), where isolated letter sounds mislead. */
export function digraphIndices(letters: readonly Letter[]): ReadonlySet<number> {
  const indices = new Set<number>();
  for (let index = 0; index < letters.length - 1; index += 1) {
    const pair = `${letters[index] ?? ''}${letters[index + 1] ?? ''}`;
    if (DIGRAPHS.has(pair)) {
      indices.add(index);
      indices.add(index + 1);
    }
  }
  return indices;
}

/** Letter positions safe to leave blank because an isolated letter sound represents them fairly. */
export function selectableGaps(letters: readonly Letter[]): number[] {
  const blocked = new Set(digraphIndices(letters));
  for (const index of REDUCED_VOWEL_INDICES[letters.join('')] ?? []) blocked.add(index);
  const gaps: number[] = [];
  for (let index = 0; index < letters.length; index += 1) {
    if (!blocked.has(index)) gaps.push(index);
  }
  return gaps;
}

function gapIndex(gap: Gap, letters: readonly Letter[], pick: (allowed: readonly number[]) => number): number {
  const allowed = selectableGaps(letters);
  const length = letters.length;
  const index =
    gap === 'first' ? 0 : gap === 'last' ? length - 1 : gap === 'middle' ? Math.floor(length / 2) : pick(allowed);
  if (!allowed.includes(index)) {
    throw new RangeError(`Gap ${String(index)} in "${letters.join('')}" is not a fair isolated-sound position.`);
  }
  return index;
}

/** A vowel's stand-ins are the other vowels; a consonant's are the common consonants. */
const CONSONANTS: readonly Letter[] = ALPHABET.filter(
  (letter) => !VOWELS.includes(letter) && letter !== 'q' && letter !== 'x',
);

/**
 * Wrong letters that sound like a fair answer for a specific spelling pattern: x sounds like "ks",
 * and before r, d and t shift toward /j/ and /ch/ (Treiman 1985).
 */
export function unfairChoice(letters: readonly Letter[], gap: number, other: Letter): boolean {
  const answer = letters[gap];
  if (answer === undefined || answer === other) return false;
  if (answer === 'x') return other === 'c' || other === 'k' || other === 's';
  const next = letters[gap + 1];
  if (answer === 'd' && next === 'r') return other === 'j';
  if (answer === 't' && next === 'r') return other === 'c' || other === 'j';
  return false;
}

/**
 * A wrong letter a child could mix up with the answer: a close sound, or for a consonant a
 * look-alike shape. Vowel shapes are not counted, so a vowel gap still has enough letters.
 */
export function confusable(answer: Letter, other: Letter): boolean {
  return similarSound(answer, other) || (!VOWELS.includes(answer) && lookAlike(answer, other));
}

/** Pure: the same seed and difficulty give the same round in every band. */
export function generateLevel(seed: number, difficulty: number, _band: Band): MissingLetterLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const word = random.pick(tier.words);
  const letters = lettersOf(emojiNames[word].text);
  const gap = gapIndex(tier.gap, letters, (allowed) => random.pick(allowed));
  const answer = letters[gap];
  if (answer === undefined) throw new RangeError(`No letter ${String(gap)} in ${word}.`);
  const choices = chooseWithAnswer(random, answer, {
    pool: VOWELS.includes(answer) ? VOWELS : CONSONANTS,
    total: tier.choices,
    clashes: (a, b) =>
      sameSound(a, b) ||
      (a === answer && unfairChoice(letters, gap, b)) ||
      (b === answer && unfairChoice(letters, gap, a)),
    confusable,
    similar: tier.similar,
  });
  return { word, letters, gap, answer, choices };
}

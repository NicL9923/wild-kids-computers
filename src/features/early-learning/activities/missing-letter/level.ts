import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { englishText } from '../../../../core/strings/defineStrings.ts';
import { strings as emojiNames } from '../../../../core/strings/shared/emoji.ts';
import { ALPHABET, isLetter, lookAlike, similarSound, VOWELS, type Letter } from '../../reading/alphabet.ts';
import { chooseWithAnswer } from '../../reading/choices.ts';
import { DIGRAPHS, graphemesOf, isDigraph, sameGraphemeSound, type Grapheme } from '../../reading/phonics.ts';
import { EARLY_SHORT_WORDS, FOUR_LETTER_WORDS, LONG_WORDS, SHORT_WORDS, type MissingLetterWord } from './words.ts';

/**
 * Missing letter: a picture, its word with one sound tile gone, and tiles to fill the gap. The
 * first rounds use early phonics steps (1 to 5) and take the first letter of a three-letter word,
 * then the last, then the vowel in the middle, which is hardest to hear. Then words grow,
 * digraphs (sh, ch, th, ck) appear as single tiles that can be blanked, and wrong choices come to
 * look or sound like the right one.
 */

type Gap = 'first' | 'last' | 'middle' | 'any';

interface Tier {
  readonly words: readonly MissingLetterWord[];
  readonly phonicsStep: number;
  readonly gap: Gap;
  readonly choices: number;
  /** How many wrong tiles look or sound like the answer. */
  readonly similar: number;
}

/** One entry per difficulty, 1 first. */
export const TIERS: readonly Tier[] = [
  { words: EARLY_SHORT_WORDS, phonicsStep: 5, gap: 'first', choices: 3, similar: 0 },
  { words: EARLY_SHORT_WORDS, phonicsStep: 5, gap: 'last', choices: 3, similar: 0 },
  { words: SHORT_WORDS, phonicsStep: 7, gap: 'middle', choices: 3, similar: 0 },
  { words: SHORT_WORDS, phonicsStep: 7, gap: 'any', choices: 4, similar: 0 },
  { words: FOUR_LETTER_WORDS, phonicsStep: 8, gap: 'any', choices: 4, similar: 0 },
  { words: FOUR_LETTER_WORDS, phonicsStep: 8, gap: 'any', choices: 4, similar: 1 },
  { words: LONG_WORDS, phonicsStep: 8, gap: 'any', choices: 5, similar: 1 },
  { words: LONG_WORDS, phonicsStep: 8, gap: 'any', choices: 5, similar: 2 },
];

export const MAX_DIFFICULTY = TIERS.length;

export interface MissingLetterLevel {
  readonly word: MissingLetterWord;
  readonly letters: readonly Grapheme[];
  /** The index of the sound tile left out. */
  readonly gap: number;
  /** The sound tile left out. */
  readonly answer: Grapheme;
  /** The tiles to pick from, in screen order. */
  readonly choices: readonly Grapheme[];
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`Missing letter has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  return tier;
}

/** Reduced or unstressed vowel positions inside specific words that sound unclear in isolation. */
const REDUCED_VOWEL_INDICES: Readonly<Record<string, readonly number[]>> = {
  rabbit: [4],
};

/** Tile positions safe to leave blank because their sound clip represents them fairly. */
export function selectableGaps(letters: readonly Grapheme[]): number[] {
  const blocked = new Set(REDUCED_VOWEL_INDICES[letters.join('')] ?? []);
  const gaps: number[] = [];
  for (let index = 0; index < letters.length; index += 1) {
    if (!blocked.has(index)) gaps.push(index);
  }
  return gaps;
}

function gapIndex(gap: Gap, letters: readonly Grapheme[], pick: (allowed: readonly number[]) => number): number {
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
 * Wrong choices that sound like a fair answer for a specific spelling pattern: x sounds like "ks",
 * and before r, d and t shift toward /j/ and /ch/ (Treiman 1985).
 */
export function unfairChoice(letters: readonly Grapheme[], gap: number, other: Grapheme): boolean {
  const answer = letters[gap];
  if (answer === undefined || answer === other) return false;
  if (answer === 'x') return other === 'c' || other === 'k' || other === 's' || other === 'ck';
  const next = letters[gap + 1];
  if (answer === 'd' && next === 'r') return other === 'j';
  if (answer === 't' && next === 'r') return other === 'c' || other === 'j' || other === 'ch';
  return false;
}

/**
 * A wrong tile a child could mix up with the answer: another digraph for a digraph, a close sound,
 * or for a consonant a look-alike shape. Vowel shapes are not counted, so a vowel gap still has
 * enough letters.
 */
export function confusable(answer: Grapheme, other: Grapheme): boolean {
  if (isDigraph(answer) && isDigraph(other)) return answer !== other;
  if (isLetter(answer) && isLetter(other)) {
    return similarSound(answer, other) || (!VOWELS.includes(answer) && lookAlike(answer, other));
  }
  return false;
}

/** Pure: the same seed and difficulty give the same round in every band. */
export function generateLevel(seed: number, difficulty: number, _band: Band): MissingLetterLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const word = random.pick(tier.words);
  const letters = graphemesOf(englishText(emojiNames[word]));
  const gap = gapIndex(tier.gap, letters, (allowed) => random.pick(allowed));
  const answer = letters[gap];
  if (answer === undefined) throw new RangeError(`No tile ${String(gap)} in ${word}.`);
  const pool: readonly Grapheme[] =
    isLetter(answer) && VOWELS.includes(answer)
      ? VOWELS
      : isDigraph(answer)
        ? [...DIGRAPHS, ...CONSONANTS]
        : CONSONANTS;
  const choices = chooseWithAnswer(random, answer, {
    pool,
    total: tier.choices,
    clashes: (a, b) =>
      sameGraphemeSound(a, b) ||
      (a === answer && unfairChoice(letters, gap, b)) ||
      (b === answer && unfairChoice(letters, gap, a)),
    confusable,
    similar: tier.similar,
  });
  return { word, letters, gap, answer, choices };
}

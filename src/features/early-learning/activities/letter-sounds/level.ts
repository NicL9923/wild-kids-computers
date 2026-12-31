import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { lookAlike, sameSound, similarSound, VOWELS, type Letter } from '../../reading/alphabet.ts';
import { chooseWithAnswer } from '../../reading/choices.ts';
import { lettersThroughStep } from '../../reading/phonics.ts';

/**
 * Letter sounds: the child hears a letter's sound and picks the letter. Difficulty follows the
 * shared phonics order in reading/phonics.ts: steps 1-2 first (m s a t p i n d), then steps 1-5,
 * steps 1-6, and all 26 letters at step 7, gradually adding choices and close sounds.
 */

const FIRST_LETTERS: readonly Letter[] = lettersThroughStep(2);
const COMMON_LETTERS: readonly Letter[] = lettersThroughStep(5);
const MOST_LETTERS: readonly Letter[] = lettersThroughStep(6);
const ALL_LETTERS: readonly Letter[] = lettersThroughStep(7);

interface Tier {
  readonly choices: number;
  readonly letters: readonly Letter[];
  /** How many wrong letters have a sound close to the answer's. */
  readonly similar: number;
  /**
   * True while no two letters in a round may look alike, such as the mirror images b, d, p, and
   * q. Telling them apart by shape is not this activity's goal, so the youngest never face it.
   */
  readonly shapesApart: boolean;
  /** True while no two vowels may share a round, so easy rounds never pair short vowels. */
  readonly vowelsApart: boolean;
}

/** One entry per difficulty, 1 first. */
const TIERS: readonly Tier[] = [
  { choices: 2, letters: FIRST_LETTERS, similar: 0, shapesApart: true, vowelsApart: true },
  { choices: 3, letters: FIRST_LETTERS, similar: 0, shapesApart: true, vowelsApart: true },
  { choices: 3, letters: COMMON_LETTERS, similar: 0, shapesApart: true, vowelsApart: true },
  { choices: 4, letters: COMMON_LETTERS, similar: 0, shapesApart: true, vowelsApart: true },
  { choices: 4, letters: COMMON_LETTERS, similar: 1, shapesApart: true, vowelsApart: false },
  { choices: 4, letters: MOST_LETTERS, similar: 1, shapesApart: false, vowelsApart: false },
  { choices: 5, letters: MOST_LETTERS, similar: 1, shapesApart: false, vowelsApart: false },
  { choices: 5, letters: ALL_LETTERS, similar: 2, shapesApart: false, vowelsApart: false },
];

export const MAX_DIFFICULTY = TIERS.length;

export interface LetterSoundsLevel {
  /** The letter whose sound the child hears. */
  readonly answer: Letter;
  /** The letters to pick from, in screen order. One of them is the answer. */
  readonly choices: readonly Letter[];
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`Letter sounds has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  return tier;
}

/** Pure: the same seed and difficulty give the same round in every band. */
export function generateLevel(seed: number, difficulty: number, _band: Band): LetterSoundsLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const answer = random.pick(tier.letters);
  const choices = chooseWithAnswer(random, answer, {
    pool: tier.letters,
    total: tier.choices,
    clashes: (a, b) =>
      sameSound(a, b) ||
      (tier.shapesApart && lookAlike(a, b)) ||
      (tier.vowelsApart && VOWELS.includes(a) && VOWELS.includes(b)),
    confusable: similarSound,
    similar: tier.similar,
  });
  return { answer, choices };
}

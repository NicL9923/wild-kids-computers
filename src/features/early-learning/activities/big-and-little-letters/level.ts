import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { ALPHABET, lookAlike, type Letter } from '../../reading/alphabet.ts';
import { chooseWithAnswer } from '../../reading/choices.ts';

/**
 * Big and little letters: a big keyboard key shows a capital letter, and the child picks its
 * lowercase partner. Starts with pairs that look alike (c, o, s, x, z), then moves to pairs that
 * look different (a, b, d, e, g, h, n, q, r) with look-alike lowercase distractors.
 */

export const LIKE_PAIRS: readonly Letter[] = ['c', 'o', 's', 'x', 'z'];
const MORE_LIKE_PAIRS: readonly Letter[] = [...LIKE_PAIRS, 'k', 'v', 'w', 'p', 'u'];
export const UNLIKE_PAIRS: readonly Letter[] = ['a', 'b', 'd', 'e', 'g', 'h', 'n', 'q', 'r'];
const HARD_UNLIKE_PAIRS: readonly Letter[] = [...UNLIKE_PAIRS, 'm', 'p', 't'];

interface Tier {
  readonly choices: number;
  readonly letters: readonly Letter[];
  /** How many wrong lowercase letters look like the answer. */
  readonly similar: number;
}

/** One entry per difficulty, 1 first. */
const TIERS: readonly Tier[] = [
  { choices: 2, letters: LIKE_PAIRS, similar: 0 },
  { choices: 3, letters: MORE_LIKE_PAIRS, similar: 0 },
  { choices: 3, letters: ALPHABET, similar: 0 },
  { choices: 4, letters: UNLIKE_PAIRS, similar: 0 },
  { choices: 4, letters: UNLIKE_PAIRS, similar: 1 },
  { choices: 5, letters: HARD_UNLIKE_PAIRS, similar: 2 },
];

export const MAX_DIFFICULTY = TIERS.length;

export interface BigAndLittleLettersLevel {
  /** The letter shown big on the key and matched small below. */
  readonly answer: Letter;
  /** The lowercase letters to choose from, in screen order. */
  readonly choices: readonly Letter[];
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(
      `Big and little letters has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  }
  return tier;
}

/** Pure: the same seed and difficulty give the same round in every band. */
export function generateLevel(seed: number, difficulty: number, _band: Band): BigAndLittleLettersLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const answer = random.pick(tier.letters);
  const choices = chooseWithAnswer(random, answer, {
    pool: ALPHABET,
    total: tier.choices,
    clashes: () => false,
    confusable: (a, b) => lookAlike(a, b, 'lower') || lookAlike(a, b, 'upper'),
    similar: tier.similar,
  });
  return { answer, choices };
}

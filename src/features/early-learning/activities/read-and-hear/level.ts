import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { TIERS } from './words.ts';

/**
 * Read and hear: shows one printed word (no picture) and three speaker buttons. One speaker says
 * the printed word; the other two say close minimal-pair words from the same phonics step.
 */

export const MAX_DIFFICULTY = TIERS.length;

export interface ReadAndHearLevel {
  readonly triadId: string;
  readonly answer: string;
  /** The three spoken words behind the speakers, in screen order. */
  readonly speakers: readonly [string, string, string];
}

/** Pure: the same seed and difficulty give the same round in every band. */
export function generateLevel(seed: number, difficulty: number, _band: Band): ReadAndHearLevel {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`Read and hear has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  const random = createRandom(seed);
  const triad = random.pick(tier.triads);
  const answer = random.pick(triad.words);
  const shuffled = random.shuffle([...triad.words]);
  const [first, second, third] = shuffled;
  if (first === undefined || second === undefined || third === undefined) {
    throw new Error(`Triad "${triad.id}" must have three words.`);
  }
  return { triadId: triad.id, answer, speakers: [first, second, third] };
}

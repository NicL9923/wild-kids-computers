import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { nearby, pickChoices } from '../../math/choices.ts';

/**
 * Count to twenty: a stepping-stone number track from 0 up to 20 with one missing number.
 * Ages 3 to 5 begin with 0 to 5 and grow through the teen numbers to 20. Ages 6 to 8 work across
 * longer tracks up to 20 and end by counting backward.
 */

export type Direction = 'up' | 'down';

interface Tier {
  readonly min: number;
  readonly max: number;
  readonly length: number;
  readonly choices: number;
  readonly direction: Direction;
}

const TIERS: readonly Tier[] = [
  { min: 0, max: 5, length: 5, choices: 3, direction: 'up' },
  { min: 0, max: 10, length: 5, choices: 3, direction: 'up' },
  { min: 0, max: 12, length: 6, choices: 3, direction: 'up' },
  { min: 5, max: 16, length: 6, choices: 3, direction: 'up' },
  { min: 10, max: 20, length: 6, choices: 3, direction: 'up' },
  { min: 0, max: 20, length: 6, choices: 4, direction: 'up' },
  { min: 8, max: 20, length: 7, choices: 4, direction: 'up' },
  { min: 0, max: 20, length: 6, choices: 4, direction: 'down' },
];

export const MAX_DIFFICULTY = TIERS.length;

export interface CountToTwentyLevel {
  readonly direction: Direction;
  /** The full sequence of numbers on the track in display order. */
  readonly track: readonly number[];
  /** Index inside `track` that is hidden as the blank tile. */
  readonly missingIndex: number;
  /** The missing number to pick. */
  readonly answer: number;
  /** Candidate numbers in ascending order, containing `answer` once. */
  readonly choices: readonly number[];
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`Count to twenty has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  return tier;
}

/** Pure: same seed and difficulty give the same track and choices. */
export function generateLevel(seed: number, difficulty: number, _band: Band): CountToTwentyLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const maxStart = tier.max - tier.length + 1;
  const low = random.int(tier.min, maxStart);
  const ascending = Array.from({ length: tier.length }, (_, index) => low + index);
  const track = tier.direction === 'up' ? ascending : ascending.toReversed();
  const missingIndex = random.int(0, tier.length - 1);
  const answer = track[missingIndex];
  if (answer === undefined) throw new Error('Count to twenty track always has a missing number.');
  const choices = pickChoices(
    random,
    answer,
    tier.choices,
    nearby(answer, 2, 0, 20),
    nearby(answer, tier.choices + 1, 0, 20),
  );
  return { direction: tier.direction, track, missingIndex, answer, choices };
}

import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { nearby, pickChoices } from '../../math/choices.ts';

/**
 * Tens and ones: place-value building with sticks of ten and single ones.
 * - `build`: the child carries or clicks tens and ones onto the mat to make a two-digit number.
 * - `read`: blocks sit on the mat and the child tells how many tens or how many ones.
 * - `trade`: the mat starts with 10 to 19 ones; the child trades 10 ones for 1 ten stick, then
 *   picks either the total number or how many tens.
 */

type TensMode = 'build' | 'read' | 'trade';
type PlaceAsk = 'tens' | 'ones' | 'total';

interface Tier {
  readonly mode: TensMode;
  readonly min: number;
  readonly max: number;
  readonly includeZeroOnes?: boolean;
  readonly asks: readonly PlaceAsk[];
}

/** One entry per difficulty, 1 first (ages 6 to 8). */
const TIERS: readonly Tier[] = [
  { mode: 'build', min: 11, max: 29, includeZeroOnes: false, asks: ['total'] },
  { mode: 'build', min: 20, max: 59, includeZeroOnes: true, asks: ['total'] },
  { mode: 'read', min: 11, max: 59, includeZeroOnes: true, asks: ['tens', 'ones'] },
  { mode: 'build', min: 40, max: 99, includeZeroOnes: true, asks: ['total'] },
  { mode: 'trade', min: 12, max: 49, includeZeroOnes: false, asks: ['total'] },
  { mode: 'trade', min: 50, max: 99, includeZeroOnes: false, asks: ['tens'] },
];

export const MAX_DIFFICULTY = TIERS.length;

export interface TensAndOnesLevel {
  readonly mode: TensMode;
  readonly target: number;
  readonly tens: number;
  readonly ones: number;
  /** Starting blocks shown on the mat (0/0 for `build`). */
  readonly startTens: number;
  readonly startOnes: number;
  /** Which quantity `read` and `trade` rounds ask the child to pick. */
  readonly ask: PlaceAsk;
  /** Correct choice value for `read` and `trade` rounds; equals `target` for `build`. */
  readonly answer: number;
  /** Numeral choices for `read` and `trade` rounds. Empty for `build`. */
  readonly choices: readonly number[];
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`Tens and ones has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  return tier;
}

/** Pure: the same seed and difficulty give the same round. */
export function generateLevel(seed: number, difficulty: number, _band: Band): TensAndOnesLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);

  let target = random.int(tier.min, tier.max);
  if (tier.includeZeroOnes === false && target % 10 === 0) {
    target = target < tier.max ? target + 1 : target - 1;
  }
  // In `trade`, we need at least 1 ten so we can break one ten into 10 extra ones.
  if (tier.mode === 'trade' && target < 11) target = 12;

  const tens = Math.floor(target / 10);
  const ones = target % 10;
  const ask = random.pick(tier.asks);

  if (tier.mode === 'build') {
    return {
      mode: 'build',
      target,
      tens,
      ones,
      startTens: 0,
      startOnes: 0,
      ask: 'total',
      answer: target,
      choices: [],
    };
  }

  if (tier.mode === 'read') {
    const answer = ask === 'tens' ? tens : ones;
    // Offer the swapped digit as a helpful distractor when it differs.
    const otherDigit = ask === 'tens' ? ones : tens;
    const pool = [...new Set([otherDigit, ...nearby(answer, 2, 0, 9), ...nearby(answer, 4, 0, 9)])].filter(
      (n) => n !== answer,
    );
    const choices = pickChoices(random, answer, 4, pool, nearby(answer, 5, 0, 9));
    return {
      mode: 'read',
      target,
      tens,
      ones,
      startTens: tens,
      startOnes: ones,
      ask,
      answer,
      choices,
    };
  }

  // Trade mode: show one fewer ten and 10 extra ones on the mat (e.g. 2 tens + 14 ones = 34).
  const startTens = tens - 1;
  const startOnes = ones + 10;
  const answer = ask === 'tens' ? tens : target;
  const choices =
    ask === 'tens'
      ? pickChoices(
          random,
          answer,
          4,
          [startTens, ones, ...nearby(answer, 2, 0, 9)].filter((n) => n >= 0 && n <= 9 && n !== answer),
          nearby(answer, 4, 0, 9),
        )
      : pickChoices(
          random,
          answer,
          4,
          [answer - 10, answer + 10, answer - 1, answer + 1, ...nearby(answer, 3, 10, 99)].filter(
            (n) => n >= 10 && n <= 99 && n !== answer,
          ),
          nearby(answer, 12, 10, 99),
        );

  return {
    mode: 'trade',
    target,
    tens,
    ones,
    startTens,
    startOnes,
    ask,
    answer,
    choices,
  };
}

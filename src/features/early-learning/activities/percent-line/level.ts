import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { nearby, pickChoices } from '../../math/choices.ts';

/**
 * Percent line: a double number line pairing 0%..100% on the bottom with 0..whole on the top.
 * - `find-part`: given a whole and a percent (50%, 25%, 75%, multiples of 10%), find the part.
 * - `find-percent`: given a part and a whole on the double line, find the percent.
 * - `find-whole` (`past`): given a benchmark percent and its part, find the 100% whole.
 */

type PercentMode = 'find-part' | 'find-percent' | 'find-whole';

interface Tier {
  readonly mode: PercentMode;
  readonly percents: readonly number[];
  readonly wholes: readonly number[];
  /** Step size for tick marks along the double number line (e.g. 25 or 10). */
  readonly tickStep: 25 | 10;
}

const TIERS: readonly Tier[] = [
  { mode: 'find-part', percents: [50], wholes: [20, 40, 60, 80, 100, 120, 200], tickStep: 25 },
  { mode: 'find-part', percents: [25, 50, 75], wholes: [20, 40, 60, 80, 100, 120, 200], tickStep: 25 },
  {
    mode: 'find-part',
    percents: [10, 20, 30, 40, 60, 70, 80, 90],
    wholes: [20, 40, 50, 60, 80, 100, 200],
    tickStep: 10,
  },
  { mode: 'find-part', percents: [10, 20, 25, 30, 50, 75, 80], wholes: [40, 60, 80, 100, 200, 400], tickStep: 10 },
  {
    mode: 'find-percent',
    percents: [20, 25, 30, 40, 50, 60, 75, 80],
    wholes: [20, 40, 60, 80, 100, 200],
    tickStep: 10,
  },
  { mode: 'find-whole', percents: [25, 50, 20, 10], wholes: [40, 60, 80, 100, 120, 160, 200], tickStep: 10 },
  { mode: 'find-whole', percents: [25, 50, 75, 20, 40], wholes: [40, 60, 80, 100, 120, 200, 300], tickStep: 10 },
];

export const MAX_PERCENT_DIFFICULTY = TIERS.length;

export interface PercentLevel {
  readonly mode: PercentMode;
  readonly percent: number;
  readonly whole: number;
  readonly part: number;
  readonly tickStep: 25 | 10;
  readonly answer: number;
  /** True when the choices are percents rather than amounts. */
  readonly choicesArePercent: boolean;
  readonly choices: readonly number[];
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(
      `Percent line has difficulty 1 to ${String(MAX_PERCENT_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  }
  return tier;
}

/** Pure: the same seed, difficulty, and band give the same round. */
export function generateLevel(seed: number, difficulty: number, _band: Band): PercentLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);

  // Pick a (percent, whole) pair whose part is always an exact whole number.
  const pairs: { percent: number; whole: number; part: number }[] = [];
  for (const percent of tier.percents) {
    for (const whole of tier.wholes) {
      if ((percent * whole) % 100 === 0) {
        pairs.push({ percent, whole, part: (percent * whole) / 100 });
      }
    }
  }
  const picked = random.pick(pairs);
  const { percent, whole, part } = picked;

  if (tier.mode === 'find-percent') {
    const traps = [part, 100 - percent, percent + 10, percent - 10, percent + 25, percent - 25].filter(
      (v) => v >= 5 && v <= 95,
    );
    const pool = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95];
    const choices = pickChoices(random, percent, 4, traps, pool);
    return {
      mode: 'find-percent',
      percent,
      whole,
      part,
      tickStep: tier.tickStep,
      answer: percent,
      choicesArePercent: true,
      choices,
    };
  }

  if (tier.mode === 'find-whole') {
    const traps = [part * 2, part * 4, part * 5, part * 10, whole - 20, whole + 20, whole - 40, whole + 40].filter(
      (v) => v >= 10 && v <= 500,
    );
    const choices = pickChoices(random, whole, 4, traps, nearby(whole, 30, 10, 500));
    return {
      mode: 'find-whole',
      percent,
      whole,
      part,
      tickStep: tier.tickStep,
      answer: whole,
      choicesArePercent: false,
      choices,
    };
  }

  // `find-part`: include `percent` itself as a plausible trap when distinct from `part`!
  const traps = [percent, whole - part, part + 10, part - 10, Math.round(whole / 2), Math.round(whole / 4)].filter(
    (v) => v >= 2 && v <= 400,
  );
  const choices = pickChoices(random, part, 4, traps, nearby(part, 12, 2, 400));
  return {
    mode: 'find-part',
    percent,
    whole,
    part,
    tickStep: tier.tickStep,
    answer: part,
    choicesArePercent: false,
    choices,
  };
}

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
    const traps = [
      part % 5 === 0 && part >= 5 && part <= 95 && Math.abs(part - percent) <= 40 ? part : -1,
      percent >= 25 && percent <= 75 ? 100 - percent : -1,
      percent + 10,
      percent - 10,
      percent + 20,
      percent - 20,
      percent + 25,
      percent - 25,
    ].filter((v) => v >= 5 && v <= 95);
    const nearPool = [percent - 15, percent - 5, percent + 5, percent + 15, percent - 30, percent + 30].filter(
      (v) => v >= 5 && v <= 95,
    );
    const pool = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95];
    const choices = pickChoices(random, percent, 4, traps, nearPool, pool);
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
    // The 100% whole must always be strictly larger than the known part.
    const minWhole = part + 1;
    const maxWhole = Math.min(600, Math.max(whole * 2, whole + 80));
    const step = whole % 20 === 0 ? 20 : 10;
    const traps = [
      part * 2,
      part * 4,
      part * 5,
      part * 10,
      whole - step,
      whole + step,
      whole - step * 2,
      whole + step * 2,
    ].filter((v) => v >= minWhole && v <= maxWhole);
    const roundPool = Array.from({ length: 12 }, (_, i) => whole + (i - 5) * step).filter(
      (v) => v !== whole && v >= minWhole && v <= maxWhole,
    );
    const choices = pickChoices(random, whole, 4, traps, roundPool, nearby(whole, 30, minWhole, maxWhole));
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

  // `find-part`: every wrong choice must lie strictly between 0 and `whole` and stay in scale.
  const minPart = 1;
  const maxPart = whole - 1;
  const step = whole >= 40 && part % 10 === 0 ? 10 : whole >= 40 && part % 5 === 0 ? 5 : 2;
  const traps = [
    // Include `percent` itself as a classic trap only when it is strictly below `whole` and plausible.
    percent < whole && Math.abs(percent - part) <= Math.max(30, whole * 0.45) ? percent : -1,
    percent >= 25 && percent <= 75 ? whole - part : -1,
    part + step,
    part - step,
    part + step * 2,
    part - step * 2,
    Math.abs(Math.round(whole / 2) - part) <= Math.max(30, whole * 0.4) ? Math.round(whole / 2) : -1,
    Math.abs(Math.round(whole / 4) - part) <= Math.max(30, whole * 0.4) ? Math.round(whole / 4) : -1,
  ].filter((v) => v >= minPart && v <= maxPart);
  const roundPool = Array.from({ length: 12 }, (_, i) => part + (i - 5) * step).filter(
    (v) => v !== part && v >= minPart && v <= maxPart,
  );
  const choices = pickChoices(random, part, 4, traps, roundPool, nearby(part, 12, minPart, maxPart));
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

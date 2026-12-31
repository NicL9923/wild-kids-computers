import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { nearby, pickChoices } from '../../math/choices.ts';

/**
 * Measure and area:
 * - `units`: lay unit tiles end-to-end beneath a bar with no gaps and count how many fit.
 * - `ruler`: read a ruler, first starting at 0 and then starting away from 0.
 * - `cover-area`: cover a rectangle with unit squares to find its area.
 * - `compute-area`: find the area of a rectangle from its labeled side lengths.
 * - `missing-side` (`past`): find an unknown side length given area and the other side.
 */

type MeasureMode = 'units' | 'ruler' | 'cover-area' | 'compute-area' | 'missing-side';
type BarTone = 'blue' | 'green' | 'orange' | 'purple';

const TONES: readonly BarTone[] = ['blue', 'green', 'orange', 'purple'];

interface Tier {
  readonly mode: MeasureMode;
  readonly min: number;
  readonly max: number;
  readonly offsetStart?: boolean;
  readonly choices: 3 | 4;
}

const TIERS: readonly Tier[] = [
  { mode: 'units', min: 3, max: 6, choices: 3 },
  { mode: 'units', min: 4, max: 8, choices: 4 },
  { mode: 'ruler', min: 2, max: 10, offsetStart: false, choices: 4 },
  { mode: 'ruler', min: 2, max: 8, offsetStart: true, choices: 4 },
  { mode: 'cover-area', min: 2, max: 4, choices: 4 },
  { mode: 'cover-area', min: 3, max: 5, choices: 4 },
  { mode: 'compute-area', min: 3, max: 7, choices: 4 },
  { mode: 'compute-area', min: 4, max: 9, choices: 4 },
  { mode: 'missing-side', min: 3, max: 9, choices: 4 },
];

export const MAX_MEASURE_DIFFICULTY = TIERS.length;

interface UnitsLevel {
  readonly mode: 'units';
  readonly length: number;
  readonly maxSlots: number;
  readonly tone: BarTone;
  readonly answer: number;
  readonly choices: readonly number[];
}

interface RulerLevel {
  readonly mode: 'ruler';
  readonly rulerMax: 12;
  readonly start: number;
  readonly end: number;
  readonly tone: BarTone;
  readonly answer: number;
  readonly choices: readonly number[];
}

interface AreaLevel {
  readonly mode: 'cover-area' | 'compute-area';
  readonly width: number;
  readonly height: number;
  readonly tone: BarTone;
  readonly answer: number;
  readonly choices: readonly number[];
}

interface MissingSideLevel {
  readonly mode: 'missing-side';
  readonly knownSide: number;
  readonly missingSide: number;
  readonly area: number;
  readonly tone: BarTone;
  readonly answer: number;
  readonly choices: readonly number[];
}

export type MeasureLevel = UnitsLevel | RulerLevel | AreaLevel | MissingSideLevel;

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(
      `Measure and area has difficulty 1 to ${String(MAX_MEASURE_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  }
  return tier;
}

/** Pure: the same seed, difficulty, and band give the same round. */
export function generateLevel(seed: number, difficulty: number, _band: Band): MeasureLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const tone = random.pick(TONES);

  if (tier.mode === 'units') {
    const length = random.int(tier.min, tier.max);
    const maxSlots = Math.max(8, length);
    const choices = pickChoices(random, length, tier.choices, nearby(length, 2, 1, 10), nearby(length, 4, 1, 10));
    return { mode: 'units', length, maxSlots, tone, answer: length, choices };
  }

  if (tier.mode === 'ruler') {
    const rulerMax = 12;
    const start = tier.offsetStart === true ? random.int(1, 5) : 0;
    const maxLen = Math.min(tier.max, rulerMax - start);
    const length = random.int(tier.min, Math.max(tier.min, maxLen));
    const end = start + length;
    // Classic offset-ruler mistake: reading the right endpoint or adding start + end.
    const traps =
      tier.offsetStart === true ? [end, end - 1, length + 1, length - 1] : [length - 1, length + 1, length + 2];
    const choices = pickChoices(
      random,
      length,
      tier.choices,
      traps.filter((v) => v >= 1 && v <= 12),
      nearby(length, 3, 1, 12),
    );
    return { mode: 'ruler', rulerMax, start, end, tone, answer: length, choices };
  }

  if (tier.mode === 'missing-side') {
    const knownSide = random.int(tier.min, tier.max);
    const missingSide = random.int(tier.min, tier.max);
    const area = knownSide * missingSide;
    const traps = [area - knownSide, missingSide - 1, missingSide + 1, knownSide].filter((v) => v >= 1 && v <= 20);
    const choices = pickChoices(random, missingSide, tier.choices, traps, nearby(missingSide, 4, 1, 20));
    return { mode: 'missing-side', knownSide, missingSide, area, tone, answer: missingSide, choices };
  }

  const width = random.int(tier.min, tier.max);
  const height = random.int(tier.min, tier.max);
  const answer = width * height;
  const perimeter = 2 * (width + height);
  const sum = width + height;
  const traps = [perimeter, sum, answer - width, answer + width, answer - height, answer + height].filter(
    (v) => v >= 2 && v <= 100,
  );
  const choices = pickChoices(random, answer, tier.choices, traps, nearby(answer, 6, 2, 100));
  return { mode: tier.mode, width, height, tone, answer, choices };
}

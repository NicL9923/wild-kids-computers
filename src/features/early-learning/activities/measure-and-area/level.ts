import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { nearby, pickChoices } from '../../math/choices.ts';

/**
 * Measure and area:
 * - `units`: lay unit tiles end-to-end beneath a real object with no gaps and count how many fit.
 * - `ruler`: read a ruler measuring a real object, first starting at 0 and then away from 0.
 * - `cover-area`: cover a garden bed, quilt, or courtyard with unit squares to find its area.
 * - `compute-area`: find the area from labeled side lengths.
 * - `missing-side` (`past`): find an unknown side length given area and the other side.
 */

type MeasureMode = 'units' | 'ruler' | 'cover-area' | 'compute-area' | 'missing-side';
export type LengthObject = 'caterpillar' | 'ribbon' | 'pencil' | 'crayon';
export type AreaSurface = 'garden-bed' | 'quilt' | 'courtyard';

const LENGTH_OBJECTS: readonly LengthObject[] = ['caterpillar', 'ribbon', 'pencil', 'crayon'];
const AREA_SURFACES: readonly AreaSurface[] = ['garden-bed', 'quilt', 'courtyard'];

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
  readonly object: LengthObject;
  readonly answer: number;
  readonly choices: readonly number[];
}

interface RulerLevel {
  readonly mode: 'ruler';
  readonly rulerMax: 12;
  readonly start: number;
  readonly end: number;
  readonly object: LengthObject;
  readonly answer: number;
  readonly choices: readonly number[];
}

interface AreaLevel {
  readonly mode: 'cover-area' | 'compute-area';
  readonly width: number;
  readonly height: number;
  readonly surface: AreaSurface;
  readonly answer: number;
  readonly choices: readonly number[];
}

interface MissingSideLevel {
  readonly mode: 'missing-side';
  readonly knownSide: number;
  readonly missingSide: number;
  readonly area: number;
  readonly surface: AreaSurface;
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

  if (tier.mode === 'units') {
    const object = random.pick(LENGTH_OBJECTS);
    const length = random.int(tier.min, tier.max);
    const maxSlots = Math.max(9, length + 1);
    const choices = pickChoices(
      random,
      length,
      tier.choices,
      nearby(length, 2, 1, maxSlots),
      nearby(length, 4, 1, maxSlots),
    );
    return { mode: 'units', length, maxSlots, object, answer: length, choices };
  }

  if (tier.mode === 'ruler') {
    const object = random.pick(LENGTH_OBJECTS);
    const rulerMax = 12;
    const start = tier.offsetStart === true ? random.int(1, 5) : 0;
    const maxLen = Math.min(tier.max, rulerMax - start);
    const length = random.int(tier.min, Math.max(tier.min, maxLen));
    const end = start + length;
    // Classic offset-ruler mistake: reading the right endpoint instead of counting intervals.
    const traps =
      tier.offsetStart === true ? [end, end - 1, length + 1, length - 1] : [length - 1, length + 1, length + 2];
    const choices = pickChoices(
      random,
      length,
      tier.choices,
      traps.filter((v) => v >= 1 && v <= 12),
      nearby(length, 3, 1, 12),
    );
    return { mode: 'ruler', rulerMax, start, end, object, answer: length, choices };
  }

  const surface = random.pick(AREA_SURFACES);

  if (tier.mode === 'missing-side') {
    const knownSide = random.int(tier.min, tier.max);
    const missingSide = random.int(tier.min, tier.max);
    const area = knownSide * missingSide;
    const minChoice = Math.max(2, missingSide - 4);
    const maxChoice = Math.min(15, missingSide + 5);
    const traps = [missingSide - 1, missingSide + 1, knownSide, missingSide - 2, missingSide + 2].filter(
      (v) => v >= minChoice && v <= maxChoice,
    );
    const choices = pickChoices(random, missingSide, tier.choices, traps, nearby(missingSide, 4, 2, 15));
    return { mode: 'missing-side', knownSide, missingSide, area, surface, answer: missingSide, choices };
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
  return { mode: tier.mode, width, height, surface, answer, choices };
}

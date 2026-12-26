import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';

type FlowerPalette = 'pink' | 'yellow' | 'blue' | 'orange';

export interface HoldLevel {
  /** Total hold time needed to bloom the flower, in milliseconds. */
  readonly holdMs: number;
  readonly palette: FlowerPalette;
}

export const BLOOM_PAUSE_MS = 1000;

const PALETTES: readonly FlowerPalette[] = ['pink', 'yellow', 'blue', 'orange'];

export const HOLD_STEPS: readonly number[] = [1000, 1400, 1800, 2200];

export function generateLevel(seed: number, difficulty: number, _band: Band): HoldLevel {
  const holdMs = HOLD_STEPS[difficulty - 1];
  if (!Number.isInteger(difficulty) || holdMs === undefined) {
    throw new RangeError(`Press and hold has difficulty 1 to ${String(HOLD_STEPS.length)}, not ${String(difficulty)}.`);
  }
  const random = createRandom(seed);
  return { holdMs, palette: random.pick(PALETTES) };
}

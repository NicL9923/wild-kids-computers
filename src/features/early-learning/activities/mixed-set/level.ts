import type { Band } from '../../../../core/bands.ts';

/**
 * Short mixed set: pure level descriptor carrying the session round seed. The component reads
 * eligible, visible, already-played games through the registry and picks three using this seed.
 */

export interface MixedSetLevel {
  readonly seed: number;
}

/** Pure: returns the deterministic seed descriptor for a mixed set session. */
export function generateLevel(seed: number, difficulty: number, _band: Band): MixedSetLevel {
  if (!Number.isInteger(difficulty) || difficulty !== 1) {
    throw new RangeError(`Short mixed set has difficulty 1, not ${String(difficulty)}.`);
  }
  return { seed };
}

import type { Color } from './color.ts';
import type { DabCanvas } from './dab.ts';
import { clamp } from './math.ts';
import { hash2 } from './random.ts';

/**
 * The grain of the paper, for dry media.
 *
 * Wax and dust catch on the high spots first and leave the hollows bare, and every further rub
 * works more of them in. The grain belongs to the paper, so it stays put under every stroke.
 */

/** The grain repeats every this many pixels, a power of two so the lookup is a mask. */
const TILE = 256;
/** Bumps and hollows this many pixels across, and how much each size counts. */
const OCTAVES = [
  { cell: 8, weight: 0.35, seed: 31 },
  { cell: 4, weight: 0.5, seed: 32 },
  { cell: 2, weight: 0.15, seed: 33 },
] as const;

let tile: Float32Array | null = null;

/** Smooth noise that wraps at the tile's edge. */
function wrappingNoise(x: number, y: number, cell: number, seed: number): number {
  const across = TILE / cell;
  const gx = Math.floor(x / cell);
  const gy = Math.floor(y / cell);
  const fx = (x - gx * cell) / cell;
  const fy = (y - gy * cell) / cell;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const at = (column: number, row: number): number => hash2(column % across, row % across, seed);
  const top = at(gx, gy) + (at(gx + 1, gy) - at(gx, gy)) * sx;
  const bottom = at(gx, gy + 1) + (at(gx + 1, gy + 1) - at(gx, gy + 1)) * sx;
  return top + (bottom - top) * sy;
}

function buildTile(): Float32Array {
  const heights = new Float32Array(TILE * TILE);
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      let height = 0;
      for (const { cell, weight, seed } of OCTAVES) height += wrappingNoise(x, y, cell, seed) * weight;
      // Noise bunches around the middle. Stretch it, so there are real peaks and hollows.
      heights[y * TILE + x] = clamp((height - 0.5) * 2.2 + 0.5, 0, 1);
    }
  }
  return heights;
}

/** How high the paper stands at pixel (x, y), from 0 in a hollow to 1 on a peak. */
export function toothAt(x: number, y: number): number {
  tile ??= buildTile();
  return tile[(y & (TILE - 1)) * TILE + (x & (TILE - 1))] ?? 0;
}

/** About how many dabs of a dry tip pass over a pixel on one stroke across it. */
const DABS_PER_PASS = 6;

/**
 * Leaves wax or dust on a pixel: a share of the way from what is there toward `most`. The share
 * builds with every dab, so rubbing fills the hollows. The first dab of a stroke counts for a
 * whole pass, so a tap leaves a mark.
 */
export function rubOn(
  canvas: DabCanvas,
  x: number,
  y: number,
  most: number,
  share: number,
  first: boolean,
  color: Color,
): void {
  const before = canvas.coverageAt(x, y);
  if (most <= before) return;
  let left = 1 - share;
  if (first) for (let dab = 1; dab < DABS_PER_PASS; dab++) left *= 1 - share;
  canvas.put(x, y, before + Math.max(1, Math.round((most - before) * (1 - left))), color.r, color.g, color.b, color.a);
}

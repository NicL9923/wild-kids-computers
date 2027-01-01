import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';

/**
 * Points on axes: standard coordinate geometry starting at origin (0, 0) where pairs name grid
 * line intersections, first in Quadrant 1 and then across all four quadrants with negative
 * coordinates, plus axis reflections in `past`.
 */

type AxesMode = 'place' | 'name' | 'reflect';
type ReflectAxis = 'x' | 'y';

export interface Coord {
  readonly x: number;
  readonly y: number;
}

export const coordKey = (c: Coord): string => `${String(c.x)},${String(c.y)}`;

interface Tier {
  readonly mode: AxesMode;
  readonly minCoord: number;
  readonly maxCoord: number;
  readonly includeOrigin?: boolean;
}

const TIERS: readonly Tier[] = [
  { mode: 'place', minCoord: 0, maxCoord: 4, includeOrigin: true },
  { mode: 'name', minCoord: 0, maxCoord: 5, includeOrigin: true },
  { mode: 'place', minCoord: 0, maxCoord: 4, includeOrigin: false },
  { mode: 'name', minCoord: 0, maxCoord: 5, includeOrigin: false },
  { mode: 'place', minCoord: -2, maxCoord: 2, includeOrigin: false },
  { mode: 'name', minCoord: -3, maxCoord: 3, includeOrigin: false },
  { mode: 'reflect', minCoord: -2, maxCoord: 2, includeOrigin: false },
];

export const MAX_AXES_DIFFICULTY = TIERS.length;

export interface AxesLevel {
  readonly mode: AxesMode;
  readonly minCoord: number;
  readonly maxCoord: number;
  /** The coordinate to place or name (for `reflect`, the reflected target). */
  readonly target: Coord;
  /** For `name`: 4 distinct coordinate choices including swapped/sign traps. Empty for `place`/`reflect`. */
  readonly choices: readonly Coord[];
  /** For `reflect`: the starting point and axis to mirror across. */
  readonly reflect?: {
    readonly from: Coord;
    readonly axis: ReflectAxis;
  };
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(
      `Points on axes has difficulty 1 to ${String(MAX_AXES_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  }
  return tier;
}

/** Pure: the same seed, difficulty, and band give the same round. */
export function generateLevel(seed: number, difficulty: number, _band: Band): AxesLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const coords: Coord[] = [];
  for (let x = tier.minCoord; x <= tier.maxCoord; x += 1) {
    for (let y = tier.minCoord; y <= tier.maxCoord; y += 1) {
      coords.push({ x, y });
    }
  }

  if (tier.mode === 'reflect') {
    const axis: ReflectAxis = random.pick(['x', 'y'] as const);
    // Pick a point off the mirror axis so the reflection is strictly different.
    const eligible = coords.filter((c) => (axis === 'x' ? c.y !== 0 : c.x !== 0));
    const from = random.pick(eligible);
    const target: Coord = axis === 'x' ? { x: from.x, y: -from.y } : { x: -from.x, y: from.y };
    return {
      mode: 'reflect',
      minCoord: tier.minCoord,
      maxCoord: tier.maxCoord,
      target,
      choices: [],
      reflect: { from, axis },
    };
  }

  const fourQuad = tier.minCoord < 0;
  // Prefer points where x !== y (and negative coordinates in four-quadrant tiers) so traps stay sharp.
  const preferred = coords.filter((c) => {
    if (tier.includeOrigin !== true && c.x === 0 && c.y === 0) return false;
    if (fourQuad) return c.x !== 0 && c.y !== 0 && (c.x < 0 || c.y < 0);
    return c.x !== c.y || (tier.includeOrigin === true && c.x === 0 && c.y === 0);
  });
  const target = random.pick(preferred.length > 0 ? preferred : coords);

  if (tier.mode === 'place') {
    return {
      mode: 'place',
      minCoord: tier.minCoord,
      maxCoord: tier.maxCoord,
      target,
      choices: [],
    };
  }

  // Name mode: build plausible distractors (swapped (y, x), flipped x/y signs, nearby neighbors).
  const traps: Coord[] = [];
  if (target.x !== target.y) traps.push({ x: target.y, y: target.x });
  if (fourQuad) {
    traps.push({ x: -target.x, y: target.y });
    traps.push({ x: target.x, y: -target.y });
    traps.push({ x: -target.x, y: -target.y });
  }
  const neighbors: Coord[] = random.shuffle([
    { x: target.x + 1, y: target.y },
    { x: target.x - 1, y: target.y },
    { x: target.x, y: target.y + 1 },
    { x: target.x, y: target.y - 1 },
    { x: target.x + 1, y: target.y + 1 },
    { x: target.x - 1, y: target.y - 1 },
  ]);
  const inBounds = (c: Coord) =>
    c.x >= tier.minCoord && c.x <= tier.maxCoord && c.y >= tier.minCoord && c.y <= tier.maxCoord;
  const wrong: Coord[] = [];
  for (const candidate of [...traps.filter(inBounds), ...neighbors.filter(inBounds), ...random.shuffle(coords)]) {
    if (wrong.length === 3) break;
    if (coordKey(candidate) === coordKey(target)) continue;
    if (wrong.some((w) => coordKey(w) === coordKey(candidate))) continue;
    wrong.push(candidate);
  }
  const choices = random.shuffle([target, ...wrong]);
  return {
    mode: 'name',
    minCoord: tier.minCoord,
    maxCoord: tier.maxCoord,
    target,
    choices,
  };
}

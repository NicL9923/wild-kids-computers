import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';

/**
 * Find the spot: coordinate-grid practice using 1-based (across, up) pairs.
 * - `paint`: the child paints 6 to 10 squares in sequence to reveal a small picture.
 * - `name`: a picture sits on the grid with one square marked; the child picks its (across, up) pair.
 */

type SpotMode = 'paint' | 'name';
export type SpotPaint = 'red' | 'blue' | 'green' | 'purple' | 'orange';

export interface Spot {
  /** 1-based column from the left. */
  readonly across: number;
  /** 1-based row from the bottom. */
  readonly up: number;
}

export interface SpotPicture {
  readonly name: 'flag' | 'heart' | 'cup' | 'crown' | 'tree' | 'house' | 'boat' | 'arrow' | 'smile' | 'star' | 'flower';
  readonly size: 4 | 5 | 6;
  readonly paint: SpotPaint;
  /** Rows top to bottom (`#` filled). */
  readonly rows: readonly string[];
}

export const SPOT_PICTURES: Readonly<Record<4 | 5 | 6, readonly SpotPicture[]>> = {
  4: [
    { name: 'cup', size: 4, paint: 'orange', rows: ['#..#', '####', '.##.', '.##.'] },
    { name: 'flag', size: 4, paint: 'red', rows: ['####', '####', '#...', '#...'] },
    { name: 'boat', size: 4, paint: 'blue', rows: ['.#..', '.##.', '####', '.##.'] },
  ],
  5: [
    { name: 'heart', size: 5, paint: 'red', rows: ['.#.#.', '#####', '#####', '.###.', '..#..'] },
    { name: 'crown', size: 5, paint: 'orange', rows: ['#.#.#', '#####', '#####', '.....', '.....'] },
    { name: 'tree', size: 5, paint: 'green', rows: ['..#..', '.###.', '.###.', '#####', '..#..'] },
    { name: 'arrow', size: 5, paint: 'purple', rows: ['..#..', '.###.', '#####', '..#..', '..#..'] },
    { name: 'smile', size: 5, paint: 'orange', rows: ['.#.#.', '.....', '#...#', '.###.', '.....'] },
  ],
  6: [
    { name: 'house', size: 6, paint: 'red', rows: ['..##..', '.####.', '######', '.#..#.', '.#..#.', '.####.'] },
    { name: 'boat', size: 6, paint: 'blue', rows: ['..##..', '..##..', '.####.', '######', '.####.', '......'] },
    { name: 'flower', size: 6, paint: 'purple', rows: ['..##..', '.####.', '..##..', '..##..', '.#..#.', '..##..'] },
    { name: 'star', size: 6, paint: 'orange', rows: ['..##..', '######', '.####.', '.#..#.', '#....#', '......'] },
  ],
};

interface Tier {
  readonly mode: SpotMode;
  readonly size: 4 | 5 | 6;
  readonly minSquares: number;
  readonly maxSquares: number;
}

const TIERS: readonly Tier[] = [
  { mode: 'paint', size: 4, minSquares: 6, maxSquares: 7 },
  { mode: 'paint', size: 5, minSquares: 7, maxSquares: 8 },
  { mode: 'paint', size: 6, minSquares: 8, maxSquares: 10 },
  { mode: 'name', size: 4, minSquares: 6, maxSquares: 10 },
  { mode: 'name', size: 5, minSquares: 6, maxSquares: 10 },
  { mode: 'name', size: 6, minSquares: 6, maxSquares: 10 },
];

export const MAX_DIFFICULTY = TIERS.length;

export interface FindTheSpotLevel {
  readonly mode: SpotMode;
  readonly size: 4 | 5 | 6;
  readonly name: SpotPicture['name'];
  readonly paint: SpotPaint;
  /** Full picture squares in 1-based (across, up). */
  readonly pictureSpots: readonly Spot[];
  /** For `paint`: squares the child paints, in prompt order (6 to 10). Empty for `name`. */
  readonly targets: readonly Spot[];
  /** For `name`: the marked square to identify. */
  readonly targetSpot: Spot;
  /** For `name`: 4 coordinate choices including the target and swapped distractor. Empty for `paint`. */
  readonly choices: readonly Spot[];
}

export const spotKey = (spot: Spot) => `${String(spot.across)},${String(spot.up)}`;

export function spotsOf(rows: readonly string[]): Spot[] {
  const size = rows.length;
  const spots: Spot[] = [];
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c += 1) {
      if (row[c] === '#') {
        spots.push({ across: c + 1, up: size - r });
      }
    }
  });
  return spots;
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`Find the spot has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  return tier;
}

/** Pure: the same seed and difficulty give the same round. */
export function generateLevel(seed: number, difficulty: number, _band: Band): FindTheSpotLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  // Filter pictures that have enough filled squares for this tier, or use any when in `name` mode.
  const allPics = SPOT_PICTURES[tier.size];
  const pool = tier.mode === 'paint' ? allPics.filter((pic) => spotsOf(pic.rows).length >= tier.minSquares) : allPics;
  const picture = random.pick(pool.length > 0 ? pool : allPics);
  const pictureSpots = spotsOf(picture.rows);

  if (tier.mode === 'paint') {
    const count = Math.min(pictureSpots.length, random.int(tier.minSquares, tier.maxSquares));
    const targets = random.sample(pictureSpots, count);
    const first = targets[0] ?? { across: 1, up: 1 };
    return {
      mode: 'paint',
      size: tier.size,
      name: picture.name,
      paint: picture.paint,
      pictureSpots,
      targets,
      targetSpot: first,
      choices: [],
    };
  }

  // Prefer off-diagonal squares so the swapped distractor (up, across) is distinct and meaningful.
  const offDiagonal = pictureSpots.filter((s) => s.across !== s.up);
  const targetSpot = random.pick(offDiagonal.length > 0 ? offDiagonal : pictureSpots);

  const candidates: Spot[] = [];
  if (targetSpot.across !== targetSpot.up) {
    candidates.push({ across: targetSpot.up, up: targetSpot.across });
  }
  for (let across = 1; across <= tier.size; across += 1) {
    for (let up = 1; up <= tier.size; up += 1) {
      if (across === targetSpot.across && up === targetSpot.up) continue;
      if (targetSpot.across !== targetSpot.up && across === targetSpot.up && up === targetSpot.across) continue;
      candidates.push({ across, up });
    }
  }
  const near = candidates.filter(
    (s) => Math.abs(s.across - targetSpot.across) <= 1 && Math.abs(s.up - targetSpot.up) <= 1,
  );
  const wrong: Spot[] = [];
  const swapped = targetSpot.across !== targetSpot.up ? [{ across: targetSpot.up, up: targetSpot.across }] : [];
  for (const candidate of [...swapped, ...random.shuffle(near), ...random.shuffle(candidates)]) {
    if (wrong.length === 3) break;
    if (wrong.some((w) => spotKey(w) === spotKey(candidate))) continue;
    wrong.push(candidate);
  }
  const choices = random.shuffle([targetSpot, ...wrong]);

  return {
    mode: 'name',
    size: tier.size,
    name: picture.name,
    paint: picture.paint,
    pictureSpots,
    targets: [],
    targetSpot,
    choices,
  };
}

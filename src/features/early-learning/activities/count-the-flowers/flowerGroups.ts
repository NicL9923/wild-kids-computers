import { BED, type Arrangement, type Flower } from './level.ts';

/** How far a child counts one at a time before fives are quicker. */
const GROUP_SIZE = 5;

interface FiveGroup {
  /** The five flowers in this ring. */
  readonly flowers: readonly Flower[];
  /** The running count spoken for this group: 5, 10, 15, ... */
  readonly total: number;
  /** Closed SVG path tracing the flowers' convex hull (or a segment for collinear rows). */
  readonly path: string;
  /** Badge center in bed coordinates. */
  readonly badge: { readonly x: number; readonly y: number };
}

export interface FlowerGrouping {
  /** Groups of five to ring when counting by fives. Empty for 10 or fewer flowers. */
  readonly groups: readonly FiveGroup[];
  /** Flowers in counting order: every ringed group in turn, then any leftovers. */
  readonly order: readonly Flower[];
}

function cross(o: Flower, a: Flower, b: Flower): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

/** 2D convex hull of `points`, returning vertices in counterclockwise order. */
function convexHull(points: readonly Flower[]): Flower[] {
  const sorted = points.toSorted((a, b) => a.x - b.x || a.y - b.y);
  if (sorted.length <= 2) return sorted;
  const lower: Flower[] = [];
  for (const point of sorted) {
    while (lower.length >= 2) {
      const a = lower[lower.length - 2];
      const b = lower[lower.length - 1];
      if (a !== undefined && b !== undefined && cross(a, b, point) <= 0) lower.pop();
      else break;
    }
    lower.push(point);
  }
  const upper: Flower[] = [];
  for (let index = sorted.length - 1; index >= 0; index -= 1) {
    const point = sorted[index];
    if (point === undefined) continue;
    while (upper.length >= 2) {
      const a = upper[upper.length - 2];
      const b = upper[upper.length - 1];
      if (a !== undefined && b !== undefined && cross(a, b, point) <= 0) upper.pop();
      else break;
    }
    upper.push(point);
  }
  lower.pop();
  upper.pop();
  return [...lower, ...upper];
}

function hullPath(points: readonly Flower[]): string {
  const hull = convexHull(points);
  const first = hull[0];
  if (first === undefined) return '';
  if (hull.length === 1) return `M ${String(first.x)} ${String(first.y)} L ${String(first.x)} ${String(first.y)}`;
  const moves = hull.map((point, index) => `${index === 0 ? 'M' : 'L'} ${String(point.x)} ${String(point.y)}`);
  return `${moves.join(' ')} Z`;
}

function badgeSpot(points: readonly Flower[], size: number): { x: number; y: number } {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const x = Math.round(Math.min(BED.width - 28, Math.max(28, (minX + maxX) / 2)));
  const y = Math.round(Math.max(22, minY - size * 0.62));
  return { x, y };
}

/**
 * Splits more than ten flowers into rings of five for skip-counting explanations. Row layouts
 * already come in rows of five. Scattered layouts sort left to right so rings never tangle.
 */
export function groupFlowersByFive(flowers: readonly Flower[], size: number, arrangement: Arrangement): FlowerGrouping {
  if (flowers.length <= GROUP_SIZE * 2) return { groups: [], order: flowers };
  const sorted = arrangement === 'scatter' ? flowers.toSorted((a, b) => a.x - b.x || a.y - b.y) : [...flowers];
  const groupCount = Math.floor(sorted.length / GROUP_SIZE);
  const groups: FiveGroup[] = Array.from({ length: groupCount }, (_, index) => {
    const slice = sorted.slice(index * GROUP_SIZE, (index + 1) * GROUP_SIZE);
    return {
      flowers: slice,
      total: (index + 1) * GROUP_SIZE,
      path: hullPath(slice),
      badge: badgeSpot(slice, size),
    };
  });
  return { groups, order: sorted };
}

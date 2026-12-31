import type { RouteSpec } from './level.ts';

export interface MapPoint {
  /** Horizontal position in percent of the network map (0..100). */
  readonly x: number;
  /** Vertical position in percent of the network map (0..100). */
  readonly y: number;
}

export const SENDER_ANCHOR: MapPoint = { x: 11, y: 50 };
export const RECEIVER_ANCHOR: MapPoint = { x: 89, y: 50 };
export const DROP_PROGRESS = 0.62;

/** Vertical center (in percent) of route `index` out of `total` routes, matching equal grid rows. */
export function routeLaneY(index: number, total: number): number {
  if (total <= 0) return 50;
  return ((index + 0.5) / total) * 100;
}

/** Horizontal router positions (in percent) evenly placed across the route lane for 1, 2, or 3 hops. */
export function routerXsForHops(hops: 1 | 2 | 3): readonly number[] {
  switch (hops) {
    case 1:
      return [50];
    case 2:
      return [39, 61];
    case 3:
      return [34, 50, 66];
  }
}

/** Polyline waypoints (in percent) from Sender through a route's routers to Receiver. */
export function routeWaypoints(route: RouteSpec, index: number, total: number): readonly MapPoint[] {
  const y = routeLaneY(index, total);
  const routers = routerXsForHops(route.hops).map((x) => ({ x, y }));
  return [SENDER_ANCHOR, { x: 24, y }, ...routers, { x: 76, y }, RECEIVER_ANCHOR];
}

/** Travel duration in milliseconds; more hops take visibly longer so out-of-order arrival makes sense. */
export function travelDurationMs(hops: 1 | 2 | 3): number {
  return 380 + hops * 180;
}

/** Interpolates a point along a polyline for `progress` in [0, 1] by path length. */
export function pointAlongPath(waypoints: readonly MapPoint[], progress: number): MapPoint {
  const first = waypoints[0];
  const last = waypoints[waypoints.length - 1];
  if (first === undefined || last === undefined) return { x: 50, y: 50 };
  if (progress <= 0 || waypoints.length === 1) return first;
  if (progress >= 1) return last;

  const segments: { readonly a: MapPoint; readonly b: MapPoint; readonly length: number }[] = [];
  let totalLength = 0;
  for (let i = 0; i < waypoints.length - 1; i += 1) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    if (a === undefined || b === undefined) continue;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    segments.push({ a, b, length });
    totalLength += length;
  }
  if (totalLength === 0) return last;

  let remaining = progress * totalLength;
  for (const seg of segments) {
    if (remaining <= seg.length || seg.length === 0) {
      const ratio = seg.length === 0 ? 1 : remaining / seg.length;
      return {
        x: seg.a.x + (seg.b.x - seg.a.x) * ratio,
        y: seg.a.y + (seg.b.y - seg.a.y) * ratio,
      };
    }
    remaining -= seg.length;
  }
  return last;
}

/** Formats percent waypoints into SVG `viewBox="0 0 1000 500"` coordinates. */
export function svgPoints(waypoints: readonly MapPoint[]): string {
  return waypoints.map((pt) => `${String(Math.round(pt.x * 10))},${String(Math.round(pt.y * 5))}`).join(' ');
}

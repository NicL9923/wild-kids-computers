import type { Place, Position } from './level.ts';

/** Scene coordinate system matching `.wi-scene` aspect-ratio `1000 / 560`. */
export const SCENE_WIDTH = 1000;
export const SCENE_HEIGHT = 560;

/** Diameter of each circular drop spot as a percentage of scene width (116 scene units, radius 58). */
const SPOT_WIDTH_PCT = 11.6;
export const SPOT_RADIUS = (SCENE_WIDTH * SPOT_WIDTH_PCT) / 200;

/**
 * Prop wrapper box in scene coordinates, matching `.wi-prop` (`left: 50%; top: 55%; width: 46%;
 * aspect-ratio: 240 / 180`).
 */
const PROP_VIEWBOX_WIDTH = 240;
const PROP_VIEWBOX_HEIGHT = 180;
const PROP_WIDTH_PCT = 46;
const PROP_CENTER_X_PCT = 50;
const PROP_CENTER_Y_PCT = 55;

const PROP_WIDTH = (SCENE_WIDTH * PROP_WIDTH_PCT) / 100;
const PROP_HEIGHT = (PROP_WIDTH * PROP_VIEWBOX_HEIGHT) / PROP_VIEWBOX_WIDTH;
const PROP_LEFT = (SCENE_WIDTH * PROP_CENTER_X_PCT) / 100 - PROP_WIDTH / 2;
const PROP_TOP = (SCENE_HEIGHT * PROP_CENTER_Y_PCT) / 100 - PROP_HEIGHT / 2;

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Rect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

type SilhouetteShape =
  | { readonly kind: 'rect'; readonly rect: Rect }
  | { readonly kind: 'polygon'; readonly points: readonly Point[] };

export interface PropGeometry {
  /** Overall front-facing bounding box of the prop in scene coordinates. */
  readonly bounds: Rect;
  /** Opaque SVG shapes of the prop in scene coordinates, used to verify `behind` occlusion. */
  readonly shapes: readonly SilhouetteShape[];
}

export interface SpotPlacement {
  /** Center X in scene coordinates (0..1000). */
  readonly x: number;
  /** Center Y in scene coordinates (0..560). */
  readonly y: number;
  /** Stacking layer relative to `.wi-prop` (z-index 2). */
  readonly zIndex: 1 | 4 | 5;
}

function viewToSceneX(vx: number): number {
  return PROP_LEFT + (vx / PROP_VIEWBOX_WIDTH) * PROP_WIDTH;
}

function viewToSceneY(vy: number): number {
  return PROP_TOP + (vy / PROP_VIEWBOX_HEIGHT) * PROP_HEIGHT;
}

function viewRect(vx: number, vy: number, vw: number, vh: number): Rect {
  return {
    left: viewToSceneX(vx),
    top: viewToSceneY(vy),
    right: viewToSceneX(vx + vw),
    bottom: viewToSceneY(vy + vh),
  };
}

function shapeRect(vx: number, vy: number, vw: number, vh: number): SilhouetteShape {
  return { kind: 'rect', rect: viewRect(vx, vy, vw, vh) };
}

function shapePolygon(points: readonly (readonly [number, number])[]): SilhouetteShape {
  return {
    kind: 'polygon',
    points: points.map(([vx, vy]) => ({ x: viewToSceneX(vx), y: viewToSceneY(vy) })),
  };
}

/** Opaque geometry for every prop, matching the SVG primitives in `PropArt`. */
export const PROP_GEOMETRY: Readonly<Record<Place, PropGeometry>> = {
  box: {
    bounds: viewRect(60, 52, 120, 106),
    shapes: [shapeRect(60, 52, 120, 106)],
  },
  tent: {
    bounds: viewRect(34, 32, 172, 126),
    shapes: [
      shapePolygon([
        [120, 32],
        [34, 158],
        [206, 158],
      ]),
    ],
  },
  table: {
    bounds: viewRect(38, 56, 164, 104),
    shapes: [
      shapeRect(38, 56, 164, 20),
      shapeRect(48, 76, 144, 14),
      shapeRect(50, 76, 18, 84),
      shapeRect(172, 76, 18, 84),
    ],
  },
  chair: {
    bounds: viewRect(66, 22, 108, 138),
    shapes: [
      shapeRect(72, 22, 96, 54),
      shapeRect(66, 74, 108, 18),
      shapeRect(74, 92, 14, 68),
      shapeRect(152, 92, 14, 68),
    ],
  },
  bed: {
    bounds: viewRect(34, 42, 172, 118),
    shapes: [shapeRect(34, 42, 18, 118), shapeRect(188, 64, 18, 96), shapeRect(46, 66, 148, 40)],
  },
};

function zFor(position: Position): 1 | 4 | 5 {
  if (position === 'behind') return 1;
  if (position === 'in-front-of') return 5;
  return 4;
}

const SPOT_CENTERS: Readonly<Record<Place, Readonly<Partial<Record<Position, Point>>>>> = {
  box: {
    on: { x: 500, y: 165 },
    in: { x: 500, y: 310 },
    behind: { x: 365, y: 345 },
    'next-to': { x: 775, y: 380 },
    'in-front-of': { x: 500, y: 454 },
  },
  tent: {
    on: { x: 500, y: 136 },
    in: { x: 500, y: 326 },
    behind: { x: 364, y: 360 },
    'next-to': { x: 785, y: 380 },
    'in-front-of': { x: 500, y: 464 },
  },
  table: {
    on: { x: 500, y: 182 },
    under: { x: 500, y: 338 },
    behind: { x: 345, y: 290 },
    'next-to': { x: 780, y: 380 },
    'in-front-of': { x: 500, y: 468 },
  },
  chair: {
    on: { x: 500, y: 206 },
    under: { x: 500, y: 342 },
    behind: { x: 380, y: 258 },
    'next-to': { x: 765, y: 380 },
    'in-front-of': { x: 500, y: 470 },
  },
  bed: {
    on: { x: 500, y: 202 },
    under: { x: 500, y: 392 },
    behind: { x: 322, y: 294 },
    'next-to': { x: 785, y: 380 },
  },
};

/** Exact scene placement for a valid `(place, position)` pair. */
export function spotPlacement(place: Place, position: Position): SpotPlacement {
  const point = SPOT_CENTERS[place][position];
  if (point === undefined) {
    throw new RangeError(`No spot placement for ${position} around ${place}.`);
  }
  return { x: point.x, y: point.y, zIndex: zFor(position) };
}

/** Percentage CSS coordinates for a spot center inside `.wi-scene`. */
export function spotPercent(place: Place, position: Position): { readonly left: string; readonly top: string } {
  const { x, y } = spotPlacement(place, position);
  return {
    left: `${((x / SCENE_WIDTH) * 100).toFixed(2)}%`,
    top: `${((y / SCENE_HEIGHT) * 100).toFixed(2)}%`,
  };
}

function pointInShape(px: number, py: number, shape: SilhouetteShape): boolean {
  if (shape.kind === 'rect') {
    const { left, top, right, bottom } = shape.rect;
    return px >= left && px <= right && py >= top && py <= bottom;
  }
  let inside = false;
  const pts = shape.points;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if (a === undefined || b === undefined) continue;
    if (a.y > py !== b.y > py && px < ((b.x - a.x) * (py - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

/** Fraction (0..1) of a circular spot hidden behind the prop's opaque SVG shapes. */
export function coveredFraction(place: Place, center: Point, radius = SPOT_RADIUS): number {
  const { shapes } = PROP_GEOMETRY[place];
  const step = 2;
  let total = 0;
  let covered = 0;
  for (let dx = -radius; dx <= radius; dx += step) {
    for (let dy = -radius; dy <= radius; dy += step) {
      if (dx * dx + dy * dy > radius * radius) continue;
      total += 1;
      const px = center.x + dx;
      const py = center.y + dy;
      if (shapes.some((shape) => pointInShape(px, py, shape))) covered += 1;
    }
  }
  return total === 0 ? 0 : covered / total;
}

/** True when a circular spot touches or overlaps a rectangle. */
export function circleIntersectsRect(center: Point, radius: number, rect: Rect): boolean {
  const nearestX = Math.max(rect.left, Math.min(center.x, rect.right));
  const nearestY = Math.max(rect.top, Math.min(center.y, rect.bottom));
  const dx = center.x - nearestX;
  const dy = center.y - nearestY;
  return dx * dx + dy * dy <= radius * radius;
}

import type { strings as shapeNames } from '../../../core/strings/shared/shapes.ts';

/**
 * The shapes the shapes activities draw, as SVG paths built in code. A shape is drawn into a
 * box of any width and height, turned by quarter turns or arbitrary angles, and supports varied
 * triangle forms and near-miss shapes ("almost" shapes that are open or have a curved side).
 * The stroke stays even because the path itself is scaled, not the SVG.
 */

export type ShapeKind = keyof typeof shapeNames;

export const SHAPE_KINDS = [
  'circle',
  'square',
  'triangle',
  'rectangle',
  'oval',
  'diamond',
  'heart',
  'star',
  'hexagon',
] as const satisfies readonly ShapeKind[];

/** Quarter turns clockwise. */
export type Turn = 0 | 90 | 180 | 270;

/** Varied forms of polygons so children learn defining attributes rather than one fixed prototype. */
export type TriangleForm = 'equilateral' | 'right' | 'scalene' | 'thin' | 'wide';

/** Near-miss non-examples: open figures or curved sides that look close to a polygon. */
export type NearMissKind = 'open-triangle' | 'curved-triangle' | 'open-square' | 'curved-square' | 'open-rectangle';

type Point = readonly [number, number];
type Segment =
  | { readonly op: 'M' | 'L'; readonly to: Point }
  | { readonly op: 'C'; readonly c1: Point; readonly c2: Point; readonly to: Point };

const poly = (points: readonly Point[]): Segment[] => points.map((to, index) => ({ op: index === 0 ? 'M' : 'L', to }));

/** A five-point star with its points touching the edges of the 0 to 100 box. */
function starPoints(): Point[] {
  const raw: Point[] = Array.from({ length: 10 }, (_, index) => {
    const radius = index % 2 === 0 ? 50 : 20;
    const angle = (Math.PI / 5) * index - Math.PI / 2;
    return [50 + radius * Math.cos(angle), 50 + radius * Math.sin(angle)];
  });
  const xs = raw.map(([x]) => x);
  const ys = raw.map(([, y]) => y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return raw.map(([x, y]) => [((x - minX) / (maxX - minX)) * 100, ((y - minY) / (maxY - minY)) * 100]);
}

/** Triangle variants inside a 0 to 100 box, each unmistakably a closed 3-sided polygon. */
const TRIANGLE_FORMS: Readonly<Record<TriangleForm, readonly Segment[]>> = {
  equilateral: poly([
    [50, 0],
    [100, 100],
    [0, 100],
  ]),
  right: poly([
    [8, 6],
    [8, 94],
    [94, 94],
  ]),
  scalene: poly([
    [22, 6],
    [96, 78],
    [4, 96],
  ]),
  thin: poly([
    [50, 2],
    [76, 98],
    [24, 98],
  ]),
  wide: poly([
    [50, 22],
    [98, 86],
    [2, 86],
  ]),
};

/** Each outline in a 0 to 100 box, before turning and scaling. Circles and ovals are arcs instead. */
const OUTLINES: Readonly<Record<Exclude<ShapeKind, 'circle' | 'oval'>, readonly Segment[]>> = {
  square: poly([
    [0, 0],
    [100, 0],
    [100, 100],
    [0, 100],
  ]),
  rectangle: poly([
    [0, 0],
    [100, 0],
    [100, 100],
    [0, 100],
  ]),
  triangle: TRIANGLE_FORMS.equilateral,
  diamond: poly([
    [50, 0],
    [100, 50],
    [50, 100],
    [0, 50],
  ]),
  hexagon: poly([
    [25, 0],
    [75, 0],
    [100, 50],
    [75, 100],
    [25, 100],
    [0, 50],
  ]),
  star: poly(starPoints()),
  heart: [
    { op: 'M', to: [50, 100] },
    { op: 'C', c1: [22, 80], c2: [0, 58], to: [0, 30] },
    { op: 'C', c1: [0, 12], c2: [13, 0], to: [27, 0] },
    { op: 'C', c1: [39, 0], c2: [47, 8], to: [50, 18] },
    { op: 'C', c1: [53, 8], c2: [61, 0], to: [73, 0] },
    { op: 'C', c1: [87, 0], c2: [100, 12], to: [100, 30] },
    { op: 'C', c1: [100, 58], c2: [78, 80], to: [50, 100] },
  ],
};

/** Near-miss paths in a 0 to 100 box. Open shapes omit the closing Z so the gap stays visible. */
const NEAR_MISSES: Readonly<Record<NearMissKind, { readonly closed: boolean; readonly segments: readonly Segment[] }>> =
  {
    'open-triangle': {
      closed: false,
      segments: [
        { op: 'M', to: [22, 72] },
        { op: 'L', to: [50, 8] },
        { op: 'L', to: [94, 92] },
        { op: 'L', to: [12, 92] },
      ],
    },
    'curved-triangle': {
      closed: true,
      segments: [
        { op: 'M', to: [50, 8] },
        { op: 'L', to: [94, 90] },
        { op: 'C', c1: [68, 44], c2: [32, 44], to: [6, 90] },
      ],
    },
    'open-square': {
      closed: false,
      segments: [
        { op: 'M', to: [12, 34] },
        { op: 'L', to: [12, 12] },
        { op: 'L', to: [88, 12] },
        { op: 'L', to: [88, 88] },
        { op: 'L', to: [12, 88] },
        { op: 'L', to: [12, 66] },
      ],
    },
    'curved-square': {
      closed: true,
      segments: [
        { op: 'M', to: [12, 14] },
        { op: 'C', c1: [36, 44], c2: [64, 44], to: [88, 14] },
        { op: 'L', to: [88, 88] },
        { op: 'L', to: [12, 88] },
      ],
    },
    'open-rectangle': {
      closed: false,
      segments: [
        { op: 'M', to: [24, 14] },
        { op: 'L', to: [92, 14] },
        { op: 'L', to: [92, 86] },
        { op: 'L', to: [8, 86] },
        { op: 'L', to: [8, 44] },
      ],
    },
  };

/** Turns a point in the 0 to 100 box clockwise by `degrees` about (50, 50). */
function rotatePoint([x, y]: Point, degrees: number): Point {
  const normalized = ((degrees % 360) + 360) % 360;
  if (normalized === 0) return [x, y];
  if (normalized === 90) return [100 - y, x];
  if (normalized === 180) return [100 - x, 100 - y];
  if (normalized === 270) return [y, 100 - x];
  const rad = (normalized * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = x - 50;
  const dy = y - 50;
  // Scale slightly inward for non-90-degree rotations so corners never clip outside the 0..100 box.
  const shrink = 1 / (Math.abs(cos) + Math.abs(sin));
  return [50 + (dx * cos - dy * sin) * shrink, 50 + (dx * sin + dy * cos) * shrink];
}

const round = (value: number) => Math.round(value * 100) / 100;

function renderSegments(
  segments: readonly Segment[],
  closed: boolean,
  width: number,
  height: number,
  degrees: number,
  inset: number,
): string {
  const w = width - inset * 2;
  const h = height - inset * 2;
  const at = (point: Point): string => {
    const [x, y] = rotatePoint(point, degrees);
    return `${round(inset + (x / 100) * w)} ${round(inset + (y / 100) * h)}`;
  };
  const parts = segments.map((segment) =>
    segment.op === 'C' ? `C${at(segment.c1)} ${at(segment.c2)} ${at(segment.to)}` : `${segment.op}${at(segment.to)}`,
  );
  return `${parts.join('')}${closed ? 'Z' : ''}`;
}

/**
 * The path for a shape filling a box `width` by `height`, kept `inset` in from every edge so a
 * stroke of twice that width stays inside the box. `by` accepts quarter turns or any angle in degrees.
 */
export function shapePath(
  kind: ShapeKind,
  width: number,
  height: number,
  by: number = 0,
  inset = 0,
  triangleForm: TriangleForm = 'equilateral',
): string {
  const w = width - inset * 2;
  const h = height - inset * 2;
  if (kind === 'circle' || kind === 'oval') {
    const [rx, ry, cy] = [round(w / 2), round(h / 2), round(inset + h / 2)];
    return `M${round(inset)} ${cy}A${rx} ${ry} 0 1 0 ${round(inset + w)} ${cy}A${rx} ${ry} 0 1 0 ${round(inset)} ${cy}Z`;
  }
  const outline = kind === 'triangle' ? TRIANGLE_FORMS[triangleForm] : OUTLINES[kind];
  return renderSegments(outline, true, width, height, by, inset);
}

/** The path for a near-miss shape, plus whether its outline is closed (open shapes have no fill). */
export function nearMissPath(
  kind: NearMissKind,
  width: number,
  height: number,
  by: number = 0,
  inset = 0,
): { readonly d: string; readonly closed: boolean } {
  const spec = NEAR_MISSES[kind];
  return {
    d: renderSegments(spec.segments, spec.closed, width, height, by, inset),
    closed: spec.closed,
  };
}

/** Number of straight sides for each basic shape kind (0 for curved shapes). */
export const SIDE_COUNT: Readonly<Record<ShapeKind, number>> = {
  circle: 0,
  oval: 0,
  heart: 0,
  triangle: 3,
  square: 4,
  rectangle: 4,
  diamond: 4,
  hexagon: 6,
  star: 10,
};

/** The paints a shape piece can wear, by name, so levels stay plain data. */
const SHAPE_PAINTS = [
  'red',
  'orange',
  'yellow',
  'green',
  'blue',
  'purple',
  'pink',
  'brown',
  'gray',
  'white',
  'sky',
  'dark',
] as const;
export type ShapePaint = (typeof SHAPE_PAINTS)[number];

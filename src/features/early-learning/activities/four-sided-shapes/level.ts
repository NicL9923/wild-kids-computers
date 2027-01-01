import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';

/**
 * All the four-sided shapes: Find every way applied to geometry properties. Every shape has
 * exact side, corner, and curve facts so a wrong choice never satisfies the active rule.
 * Higher levels rotate shapes so the child checks sides and corners rather than orientation.
 */

const SHAPE_IDS = [
  'square',
  'rectangle',
  'rhombus',
  'trapezoid',
  'kite-shape',
  'parallelogram',
  'equilateral-triangle',
  'right-triangle',
  'wide-triangle',
  'pentagon',
  'hexagon',
  'octagon',
  'circle',
  'oval',
] as const;

export type ShapeSpecId = (typeof SHAPE_IDS)[number];

export interface ShapeSpec {
  readonly id: ShapeSpecId;
  /** Count of straight sides (0 for curved shapes). */
  readonly sides: number;
  /** Count of 90-degree square corners. */
  readonly rightAngles: number;
  readonly curved: boolean;
  /** SVG polygon points in a 100x100 viewBox, or null for ellipse/circle. */
  readonly points: string | null;
}

export const SHAPE_SPECS: Readonly<Record<ShapeSpecId, ShapeSpec>> = {
  square: { id: 'square', sides: 4, rightAngles: 4, curved: false, points: '22,22 78,22 78,78 22,78' },
  rectangle: { id: 'rectangle', sides: 4, rightAngles: 4, curved: false, points: '14,28 86,28 86,72 14,72' },
  rhombus: { id: 'rhombus', sides: 4, rightAngles: 0, curved: false, points: '50,12 72,50 50,88 28,50' },
  trapezoid: { id: 'trapezoid', sides: 4, rightAngles: 0, curved: false, points: '28,22 72,22 88,78 12,78' },
  'kite-shape': { id: 'kite-shape', sides: 4, rightAngles: 0, curved: false, points: '50,10 78,38 50,90 22,38' },
  parallelogram: { id: 'parallelogram', sides: 4, rightAngles: 0, curved: false, points: '28,24 88,24 72,76 12,76' },
  'equilateral-triangle': {
    id: 'equilateral-triangle',
    sides: 3,
    rightAngles: 0,
    curved: false,
    points: '50,14 88,82 12,82',
  },
  'right-triangle': { id: 'right-triangle', sides: 3, rightAngles: 1, curved: false, points: '18,18 18,82 82,82' },
  'wide-triangle': { id: 'wide-triangle', sides: 3, rightAngles: 0, curved: false, points: '50,34 90,76 10,76' },
  pentagon: { id: 'pentagon', sides: 5, rightAngles: 0, curved: false, points: '50,12 86,38 72,84 28,84 14,38' },
  hexagon: { id: 'hexagon', sides: 6, rightAngles: 0, curved: false, points: '50,12 83,31 83,69 50,88 17,69 17,31' },
  octagon: {
    id: 'octagon',
    sides: 8,
    rightAngles: 0,
    curved: false,
    points: '34,12 66,12 88,34 88,66 66,88 34,88 12,66 12,34',
  },
  circle: { id: 'circle', sides: 0, rightAngles: 0, curved: true, points: null },
  oval: { id: 'oval', sides: 0, rightAngles: 0, curved: true, points: null },
};

const SHAPE_RULES = [
  'four-sides',
  'three-sides',
  'more-than-four',
  'curved',
  'square-corners',
  'all-straight',
] as const;

export type ShapeRuleId = (typeof SHAPE_RULES)[number];

/** True when `spec` strictly satisfies `rule`. */
export function matchesShapeRule(spec: ShapeSpec, rule: ShapeRuleId): boolean {
  switch (rule) {
    case 'four-sides':
      return spec.sides === 4;
    case 'three-sides':
      return spec.sides === 3;
    case 'more-than-four':
      return spec.sides > 4;
    case 'curved':
      return spec.curved;
    case 'square-corners':
      return spec.rightAngles === 4;
    case 'all-straight':
      return !spec.curved;
  }
}

interface Tier {
  readonly rules: readonly ShapeRuleId[];
  readonly total: number;
  readonly rotate: boolean;
}

const TIERS: readonly Tier[] = [
  { rules: ['four-sides', 'three-sides', 'curved'], total: 5, rotate: false },
  { rules: ['four-sides', 'three-sides', 'more-than-four'], total: 6, rotate: false },
  { rules: ['four-sides', 'more-than-four', 'square-corners'], total: 6, rotate: true },
  { rules: ['four-sides', 'three-sides', 'square-corners', 'all-straight'], total: 6, rotate: true },
  { rules: ['four-sides', 'more-than-four', 'square-corners', 'all-straight'], total: 7, rotate: true },
  { rules: ['four-sides', 'three-sides', 'more-than-four', 'square-corners'], total: 8, rotate: true },
  { rules: ['four-sides', 'square-corners', 'more-than-four', 'all-straight'], total: 8, rotate: true },
  { rules: ['four-sides', 'square-corners', 'more-than-four', 'three-sides'], total: 8, rotate: true },
];

export const MAX_DIFFICULTY = 6;
export const MAX_PAST_DIFFICULTY = TIERS.length;

interface ShapeItem {
  readonly id: ShapeSpecId;
  readonly rotation: number;
}

export interface FourSidedShapesLevel {
  readonly rule: ShapeRuleId;
  readonly items: readonly ShapeItem[];
  readonly matchingIds: readonly ShapeSpecId[];
}

const ROTATIONS = [0, 15, 28, -22, 40, -35] as const;

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(
      `Four-sided shapes has difficulty 1 to ${String(MAX_PAST_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  }
  return tier;
}

/** Pure: builds a solvable Find every way geometry round where wrong choices never fit the rule. */
export function generateLevel(seed: number, difficulty: number, _band: Band): FourSidedShapesLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const rule = random.pick(tier.rules);
  const allSpecs = SHAPE_IDS.map((id) => SHAPE_SPECS[id]);
  const valid = allSpecs.filter((spec) => matchesShapeRule(spec, rule));
  const invalid = allSpecs.filter((spec) => !matchesShapeRule(spec, rule));

  const maxMatches = Math.min(valid.length, Math.max(2, tier.total - 2));
  const minMatches = Math.min(valid.length, 2);
  const matchCount = Math.min(maxMatches, Math.max(minMatches, Math.ceil(tier.total / 2)));
  const distractorCount = Math.min(invalid.length, tier.total - matchCount);

  const chosenValid = random.sample(valid, matchCount);
  const chosenInvalid = random.sample(invalid, distractorCount);
  const combined = random.shuffle([...chosenValid, ...chosenInvalid]);

  const items: ShapeItem[] = combined.map((spec) => ({
    id: spec.id,
    rotation: tier.rotate && !spec.curved ? random.pick(ROTATIONS) : 0,
  }));
  const matchingIds = items.filter((item) => matchesShapeRule(SHAPE_SPECS[item.id], rule)).map((item) => item.id);

  return { rule, items, matchingIds };
}

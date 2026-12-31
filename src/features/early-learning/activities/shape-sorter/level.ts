import type { Band } from '../../../../core/bands.ts';
import { createRandom, type Random } from '../../../../core/activityKit/random.ts';
import { chooseWithAnswer } from '../../reading/choices.ts';
import {
  SIDE_COUNT,
  type NearMissKind,
  type ShapeKind,
  type ShapePaint,
  type TriangleForm,
} from '../../shapes/shapes.ts';

/**
 * Shape sorter:
 * - `holes`: varied and turned shapes go into their matching holes on a wooden lid.
 * - `find-all`: find every triangle (or square or rectangle) among turned, thin, wide, and
 *   near-miss ("almost") shapes that are open or have a curved side.
 * - `sort-sides`: sort varied and turned shapes into bins by how many straight sides and corners
 *   they have.
 */

const BASIC: readonly ShapeKind[] = ['circle', 'square', 'triangle'];
const COMMON: readonly ShapeKind[] = [...BASIC, 'rectangle', 'heart', 'star'];
const ALL: readonly ShapeKind[] = [...COMMON, 'oval', 'diamond', 'hexagon'];

/** Shapes a young child mixes up. */
const ALIKE: readonly (readonly [ShapeKind, ShapeKind])[] = [
  ['circle', 'oval'],
  ['circle', 'hexagon'],
  ['square', 'rectangle'],
  ['square', 'diamond'],
];

export function lookAlike(a: ShapeKind, b: ShapeKind): boolean {
  return ALIKE.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

/**
 * Default boxes, with 100 as the size of a square. Each side stays at least 75 units so targets
 * stay easy to grab.
 */
export const FORMS: Readonly<Record<ShapeKind, { readonly width: number; readonly height: number }>> = {
  circle: { width: 100, height: 100 },
  square: { width: 92, height: 92 },
  triangle: { width: 110, height: 96 },
  rectangle: { width: 136, height: 76 },
  oval: { width: 136, height: 86 },
  diamond: { width: 80, height: 118 },
  heart: { width: 106, height: 96 },
  star: { width: 108, height: 104 },
  hexagon: { width: 112, height: 98 },
};

const TRIANGLE_FORMS: readonly TriangleForm[] = ['equilateral', 'right', 'scalene', 'thin', 'wide'];
const TURNS_GENTLE: readonly number[] = [0, 90, 180, 270];
const TURNS_VARIED: readonly number[] = [0, 30, 45, 90, 135, 180, 225, 270, 315];

/** Bright paints, so every piece stands out from the dark holes. */
const PIECE_PAINTS: readonly ShapePaint[] = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink'];

export type FindTargetShape = 'triangle' | 'square' | 'rectangle';
export type SideBin = 'curved-0' | 'sides-3' | 'sides-4' | 'sides-more';

interface HolesTier {
  readonly mode: 'holes';
  readonly shapes: number;
  readonly pool: readonly ShapeKind[];
  /** How many shapes look like the first one. 0 means no two shapes in the round look alike. */
  readonly alike: number;
  readonly varyTurn: boolean;
}

interface FindAllTier {
  readonly mode: 'find-all';
  readonly targets: readonly FindTargetShape[];
  readonly totalCards: 5 | 6;
  readonly matchCount: readonly [min: number, max: number];
  readonly nearMissCount: 1 | 2;
}

interface SortSidesTier {
  readonly mode: 'sort-sides';
  readonly bins: readonly SideBin[];
  readonly pieces: 4 | 5 | 6;
}

type Tier = HolesTier | FindAllTier | SortSidesTier;

/** One entry per difficulty, 1 first. */
const TIERS: readonly Tier[] = [
  { mode: 'holes', shapes: 2, pool: BASIC, alike: 0, varyTurn: false },
  { mode: 'holes', shapes: 3, pool: BASIC, alike: 0, varyTurn: true },
  { mode: 'holes', shapes: 3, pool: COMMON, alike: 0, varyTurn: true },
  { mode: 'holes', shapes: 4, pool: COMMON, alike: 0, varyTurn: true },
  { mode: 'find-all', targets: ['triangle'], totalCards: 5, matchCount: [2, 3], nearMissCount: 1 },
  { mode: 'holes', shapes: 5, pool: ALL, alike: 1, varyTurn: true },
  {
    mode: 'find-all',
    targets: ['triangle', 'square', 'rectangle'],
    totalCards: 6,
    matchCount: [2, 3],
    nearMissCount: 2,
  },
  { mode: 'sort-sides', bins: ['sides-3', 'sides-4'], pieces: 4 },
  { mode: 'sort-sides', bins: ['curved-0', 'sides-3', 'sides-4'], pieces: 5 },
  { mode: 'sort-sides', bins: ['sides-3', 'sides-4', 'sides-more'], pieces: 6 },
];

export const MAX_DIFFICULTY = TIERS.length;

export type PieceId = `piece-${number}`;

interface HolePiece {
  readonly id: PieceId;
  readonly shape: ShapeKind;
  readonly paint: ShapePaint;
  readonly turn: number;
  readonly triangleForm: TriangleForm;
  readonly width: number;
  readonly height: number;
}

interface HoleSlot {
  readonly shape: ShapeKind;
  readonly turn: number;
  readonly triangleForm: TriangleForm;
  readonly width: number;
  readonly height: number;
}

export interface HolesLevel {
  readonly mode: 'holes';
  readonly pieces: readonly HolePiece[];
  readonly holes: readonly HoleSlot[];
}

interface FindCardBase {
  readonly id: PieceId;
  readonly isMatch: boolean;
  readonly paint: ShapePaint;
  readonly turn: number;
  readonly triangleForm: TriangleForm;
  readonly width: number;
  readonly height: number;
}

export type FindCard =
  | (FindCardBase & { readonly isNearMiss: true; readonly kind: NearMissKind })
  | (FindCardBase & { readonly isNearMiss: false; readonly kind: ShapeKind });

export interface FindAllLevel {
  readonly mode: 'find-all';
  readonly targetShape: FindTargetShape;
  readonly cards: readonly FindCard[];
}

interface SidePiece {
  readonly id: PieceId;
  readonly shape: ShapeKind;
  readonly bin: SideBin;
  readonly paint: ShapePaint;
  readonly turn: number;
  readonly triangleForm: TriangleForm;
  readonly width: number;
  readonly height: number;
}

export interface SortSidesLevel {
  readonly mode: 'sort-sides';
  readonly bins: readonly SideBin[];
  readonly pieces: readonly SidePiece[];
}

export type ShapeSorterLevel = HolesLevel | FindAllLevel | SortSidesLevel;

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`Shape sorter has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  return tier;
}

/** Which side-count bin a shape belongs to. */
export function binForShape(shape: ShapeKind): SideBin {
  const sides = SIDE_COUNT[shape];
  if (sides === 0) return 'curved-0';
  if (sides === 3) return 'sides-3';
  if (sides === 4) return 'sides-4';
  return 'sides-more';
}

function variedBox(
  random: Random,
  shape: ShapeKind,
  vary: boolean,
): {
  width: number;
  height: number;
  turn: number;
  triangleForm: TriangleForm;
} {
  const base = FORMS[shape];
  if (!vary) return { width: base.width, height: base.height, turn: 0, triangleForm: 'equilateral' };
  if (shape === 'triangle') {
    const triangleForm = random.pick(TRIANGLE_FORMS);
    const turn = random.pick(TURNS_VARIED);
    return { width: 106, height: 106, turn, triangleForm };
  }
  if (shape === 'rectangle') {
    const tall = random.next() < 0.5;
    return {
      width: tall ? 80 : 132,
      height: tall ? 116 : 80,
      turn: 0,
      triangleForm: 'equilateral',
    };
  }
  if (shape === 'oval') {
    const tall = random.next() < 0.5;
    return {
      width: tall ? 84 : 132,
      height: tall ? 116 : 84,
      turn: 0,
      triangleForm: 'equilateral',
    };
  }
  if (shape === 'square') {
    // Keep square orientation distinct from a narrow diamond while still varying turns.
    return { width: 92, height: 92, turn: random.pick([0, 20, 90, 180] as const), triangleForm: 'equilateral' };
  }
  if (shape === 'circle') return { width: base.width, height: base.height, turn: 0, triangleForm: 'equilateral' };
  return {
    width: base.width,
    height: base.height,
    turn: random.pick(TURNS_GENTLE),
    triangleForm: 'equilateral',
  };
}

const NEAR_MISSES_FOR: Readonly<Record<FindTargetShape, readonly NearMissKind[]>> = {
  triangle: ['open-triangle', 'curved-triangle'],
  square: ['open-square', 'curved-square'],
  rectangle: ['open-rectangle', 'curved-square'],
};

const OTHER_SHAPES_FOR: Readonly<Record<FindTargetShape, readonly ShapeKind[]>> = {
  triangle: ['square', 'rectangle', 'diamond', 'hexagon', 'circle', 'oval'],
  square: ['triangle', 'circle', 'oval', 'hexagon', 'diamond', 'heart'],
  rectangle: ['triangle', 'circle', 'oval', 'hexagon', 'diamond', 'star'],
};

function generateFindAll(random: Random, tier: FindAllTier): FindAllLevel {
  const targetShape = random.pick(tier.targets);
  const matches = random.int(tier.matchCount[0], tier.matchCount[1]);
  const nearMissPool = NEAR_MISSES_FOR[targetShape];
  const nearCount = Math.min(tier.nearMissCount, nearMissPool.length);
  const otherCount = tier.totalCards - matches - nearCount;

  const paints = random.sample(PIECE_PAINTS, tier.totalCards);
  let paintIdx = 0;
  const nextPaint = (): ShapePaint => {
    const paint = paints[paintIdx % paints.length] ?? 'red';
    paintIdx += 1;
    return paint;
  };

  type RawFindCard =
    | (Omit<FindCardBase, 'id'> & { readonly isNearMiss: true; readonly kind: NearMissKind })
    | (Omit<FindCardBase, 'id'> & { readonly isNearMiss: false; readonly kind: ShapeKind });
  const rawCards: RawFindCard[] = [];
  const usedForms = random.sample(TRIANGLE_FORMS, Math.min(matches, TRIANGLE_FORMS.length));
  const usedTurns = random.sample([0, 45, 90, 135, 180, 225, 270] as const, matches);
  for (let i = 0; i < matches; i += 1) {
    const form = targetShape === 'triangle' ? (usedForms[i] ?? 'equilateral') : 'equilateral';
    const turn =
      targetShape === 'rectangle'
        ? 0
        : targetShape === 'square'
          ? (([0, 25, 45] as const)[i % 3] ?? 0)
          : (usedTurns[i] ?? 0);
    const tallRect = targetShape === 'rectangle' && i % 2 === 1;
    rawCards.push({
      kind: targetShape,
      isNearMiss: false,
      isMatch: true,
      paint: nextPaint(),
      turn,
      triangleForm: form,
      width: targetShape === 'rectangle' ? (tallRect ? 78 : 130) : 104,
      height: targetShape === 'rectangle' ? (tallRect ? 116 : 78) : 104,
    });
  }

  for (const miss of random.sample(nearMissPool, nearCount)) {
    rawCards.push({
      kind: miss,
      isNearMiss: true,
      isMatch: false,
      paint: nextPaint(),
      turn: random.pick([0, 90, 180, 270] as const),
      triangleForm: 'equilateral',
      width: 104,
      height: 104,
    });
  }

  for (const other of random.sample(OTHER_SHAPES_FOR[targetShape], otherCount)) {
    const box = variedBox(random, other, true);
    rawCards.push({
      kind: other,
      isNearMiss: false,
      isMatch: false,
      paint: nextPaint(),
      turn: box.turn,
      triangleForm: box.triangleForm,
      width: box.width,
      height: box.height,
    });
  }

  const cards = random.shuffle(rawCards).map((card, index): FindCard => ({ ...card, id: `piece-${index}` }));
  return { mode: 'find-all', targetShape, cards };
}

const SHAPES_BY_BIN: Readonly<Record<SideBin, readonly ShapeKind[]>> = {
  'curved-0': ['circle', 'oval'],
  'sides-3': ['triangle'],
  'sides-4': ['square', 'rectangle', 'diamond'],
  'sides-more': ['hexagon', 'star'],
};

function generateSortSides(random: Random, tier: SortSidesTier): SortSidesLevel {
  // Guarantee every bin gets at least one shape so every bin is active and meaningful.
  const chosenBins: SideBin[] = [...tier.bins];
  while (chosenBins.length < tier.pieces) {
    chosenBins.push(random.pick(tier.bins));
  }
  const paints = random.sample(PIECE_PAINTS, tier.pieces);
  const pieces = random.shuffle(chosenBins).map((bin, index): SidePiece => {
    const shape = random.pick(SHAPES_BY_BIN[bin]);
    const box = variedBox(random, shape, true);
    return {
      id: `piece-${index}`,
      shape,
      bin,
      paint: paints[index] ?? 'blue',
      turn: box.turn,
      triangleForm: box.triangleForm,
      width: box.width,
      height: box.height,
    };
  });
  return { mode: 'sort-sides', bins: tier.bins, pieces };
}

/** Pure: the same seed and difficulty give the same round in every band. */
export function generateLevel(seed: number, difficulty: number, _band: Band): ShapeSorterLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);

  if (tier.mode === 'find-all') return generateFindAll(random, tier);
  if (tier.mode === 'sort-sides') return generateSortSides(random, tier);

  const anchors = tier.pool.filter(
    (shape) => tier.pool.filter((other) => lookAlike(shape, other)).length >= tier.alike,
  );
  const shapes = chooseWithAnswer(random, random.pick(anchors), {
    pool: tier.pool,
    total: tier.shapes,
    clashes: (a, b) => tier.alike === 0 && lookAlike(a, b),
    confusable: lookAlike,
    similar: tier.alike,
  });
  const paints = random.sample(PIECE_PAINTS, shapes.length);
  const pieces = shapes.map((shape, index): HolePiece => {
    const box = variedBox(random, shape, tier.varyTurn);
    return {
      id: `piece-${index}`,
      shape,
      paint: paints[index] ?? 'red',
      turn: box.turn,
      triangleForm: box.triangleForm,
      width: box.width,
      height: box.height,
    };
  });
  const holes = random.shuffle(
    pieces.map(({ shape, turn, triangleForm, width, height }): HoleSlot => ({
      shape,
      turn,
      triangleForm,
      width,
      height,
    })),
  );
  return { mode: 'holes', pieces, holes };
}

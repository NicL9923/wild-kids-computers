import type { Band } from '../../../../core/bands.ts';
import { createRandom, type Random } from '../../../../core/activityKit/random.ts';
import { PICTURE_SETS, type Picture } from '../../logic/pictures.ts';

/**
 * Picture sudoku: a small grid where each picture goes once in every row and every column, and
 * on the 4 by 4 grid once in every 2 by 2 box, and on the 6 by 6 grid once in every 2 by 3 box.
 * Some squares are empty.
 *
 * Every empty square can be filled by looking only at what is already there: at each step some
 * empty square has just one picture left that its row, column, and box do not already hold.
 * That makes the solution the only one, which the level test checks again with a full solver.
 */

type Grid = readonly (readonly number[])[];
type GridSize = 3 | 4 | 6;

interface Tier {
  readonly size: GridSize;
  readonly blanks: number;
}

/** One entry per difficulty, 1 first. Each step widens the grid or empties more squares. */
const TIERS: readonly Tier[] = [
  { size: 3, blanks: 1 },
  { size: 3, blanks: 2 },
  { size: 3, blanks: 4 },
  { size: 3, blanks: 5 },
  { size: 4, blanks: 4 },
  { size: 4, blanks: 7 },
  { size: 4, blanks: 10 },
  { size: 6, blanks: 10 },
  { size: 6, blanks: 14 },
  { size: 6, blanks: 18 },
];

export const MAX_DIFFICULTY = TIERS.length;

export interface SudokuLevel {
  readonly size: GridSize;
  /** True when the grid has boxes: 2 by 2 on a 4 by 4 grid, 2 by 3 on a 6 by 6 grid. */
  readonly boxes: boolean;
  /** The picture each number stands for. */
  readonly pictures: readonly Picture[];
  /** The full grid, row by row, as picture numbers. */
  readonly solution: Grid;
  /** The squares that start empty, as [row, column], in reading order. */
  readonly blanks: readonly (readonly [number, number])[];
}

/** Box height and width for a grid with boxes. Returns [0, 0] for a 3 by 3 grid. */
export function boxShape(size: number): readonly [rows: number, columns: number] {
  if (size === 4) return [2, 2];
  if (size === 6) return [2, 3];
  return [0, 0];
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`Picture sudoku has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  return tier;
}

/** The number in a square, or null when it is empty. */
type Puzzle = (number | null)[][];

/** The squares that share a row, a column, or (with boxes) a box with [row, column]. */
export function peersOf(size: number, boxes: boolean, row: number, column: number): [number, number][] {
  const [boxRows, boxCols] = boxShape(size);
  const peers: [number, number][] = [];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (r === row && c === column) continue;
      const sameBox =
        boxes &&
        boxRows > 0 &&
        boxCols > 0 &&
        Math.floor(r / boxRows) === Math.floor(row / boxRows) &&
        Math.floor(c / boxCols) === Math.floor(column / boxCols);
      if (r === row || c === column || sameBox) peers.push([r, c]);
    }
  }
  return peers;
}

/** The numbers an empty square can still take. */
export function candidates(
  puzzle: readonly (readonly (number | null)[])[],
  boxes: boolean,
  row: number,
  column: number,
): number[] {
  const size = puzzle.length;
  const used = new Set(peersOf(size, boxes, row, column).map(([r, c]) => puzzle[r]?.[c] ?? null));
  return Array.from({ length: size }, (_, value) => value).filter((value) => !used.has(value));
}

/**
 * Fills squares that have only one picture left until none is empty. Returns false when it gets
 * stuck, which means the puzzle needs harder reasoning than looking at a row, column, and box.
 */
export function solvesBySingles(start: readonly (readonly (number | null)[])[], boxes: boolean): boolean {
  const puzzle: Puzzle = start.map((row) => [...row]);
  for (;;) {
    let empty = 0;
    let progressed = false;
    puzzle.forEach((row, r) =>
      row.forEach((value, c) => {
        if (value !== null) return;
        empty += 1;
        const left = candidates(puzzle, boxes, r, c);
        if (left.length === 1) {
          row[c] = left[0] ?? null;
          progressed = true;
        }
      }),
    );
    if (empty === 0) return true;
    if (!progressed) return false;
  }
}

/**
 * A full grid: a base valid pattern with its rows, columns, and pictures shuffled. On grids with
 * boxes, rows shuffle only within their band and bands shuffle together, and columns shuffle only
 * within their stack and stacks shuffle together, so every box still holds each picture once.
 */
function solutionGrid(random: Random, size: GridSize): number[][] {
  const base = (r: number, c: number): number => {
    if (size === 3) return (r + c) % 3;
    if (size === 4) return (2 * (r % 2) + Math.floor(r / 2) + c) % 4;
    return (3 * (r % 2) + Math.floor(r / 2) + c) % 6;
  };
  const shuffleBands = (bandCount: number, bandSize: number): number[] =>
    random
      .shuffle(Array.from({ length: bandCount }, (_, index) => index))
      .flatMap((band) =>
        random.shuffle(Array.from({ length: bandSize }, (_, index) => index)).map((within) => band * bandSize + within),
      );
  const rows = size === 3 ? random.shuffle([0, 1, 2]) : size === 4 ? shuffleBands(2, 2) : shuffleBands(3, 2);
  const columns = size === 3 ? random.shuffle([0, 1, 2]) : size === 4 ? shuffleBands(2, 2) : shuffleBands(2, 3);
  const symbols = random.shuffle(Array.from({ length: size }, (_, index) => index));
  return rows.map((r) => columns.map((c) => symbols[base(r, c)] ?? 0));
}

/** Pure: the same seed and difficulty give the same puzzle. The band does not change it. */
export function generateLevel(seed: number, difficulty: number, _band: Band): SudokuLevel {
  const tier = tierFor(difficulty);
  const boxes = tier.size > 3;
  const random = createRandom(seed);
  const pictures = random.sample(PICTURE_SETS.animals, tier.size);
  const solution = solutionGrid(random, tier.size);
  const squares = solution.flatMap((row, r) => row.map((_, c) => [r, c] as const));
  // One pass over the squares in random order, emptying each one that leaves the puzzle solvable
  // by looking. If one pass falls short on a 6 by 6 grid, retry with a fresh shuffle of squares.
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const puzzle: Puzzle = solution.map((row) => [...row]);
    const blanks: (readonly [number, number])[] = [];
    for (const [r, c] of random.shuffle(squares)) {
      if (blanks.length === tier.blanks) break;
      const row = puzzle[r];
      if (row === undefined) continue;
      row[c] = null;
      if (solvesBySingles(puzzle, boxes)) blanks.push([r, c]);
      else row[c] = solution[r]?.[c] ?? null;
    }
    if (blanks.length === tier.blanks) {
      const inReadingOrder = blanks.toSorted(([r1, c1], [r2, c2]) => r1 - r2 || c1 - c2);
      return { size: tier.size, boxes, pictures, solution, blanks: inReadingOrder };
    }
  }
  throw new Error(`No puzzle with ${String(tier.blanks)} empty squares for seed ${String(seed)}.`);
}

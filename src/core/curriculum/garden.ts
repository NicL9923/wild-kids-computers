import { createRandom } from '../activityKit/random.ts';
import { visualBand, type Band, type VisualBand } from '../bands.ts';

export type Move = 'right' | 'up' | 'left' | 'down';

/** The Coding lab's grid. Cells count row by row from the top left. */
export interface Garden {
  readonly width: number;
  readonly height: number;
  readonly start: number;
  readonly flower: number;
  readonly rocks: readonly number[];
  /** How many steps the program box holds. */
  readonly limit: number;
  readonly moves: readonly Move[];
}

interface Recipe {
  readonly width: number;
  readonly height: number;
  readonly rocks: number;
  readonly limit: number;
  readonly moves: readonly Move[];
  /** The fewest steps a garden may need, so it is not solved by one press. */
  readonly shortest: number;
}

const ALL: readonly Move[] = ['left', 'up', 'down', 'right'];
const RECIPES: Record<VisualBand, Recipe> = {
  'band-3-5': { width: 3, height: 3, rocks: 0, limit: 4, moves: ['right', 'up'], shortest: 2 },
  'band-6-8': { width: 4, height: 3, rocks: 2, limit: 8, moves: ALL, shortest: 4 },
  'band-9-12': { width: 5, height: 4, rocks: 5, limit: 12, moves: ALL, shortest: 6 },
};

/** The cell one step away, or null off the edge or into a rock. */
function step(garden: Garden, at: number, move: Move): number | null {
  const x = (at % garden.width) + (move === 'left' ? -1 : move === 'right' ? 1 : 0);
  const y = Math.floor(at / garden.width) + (move === 'up' ? -1 : move === 'down' ? 1 : 0);
  if (x < 0 || x >= garden.width || y < 0 || y >= garden.height) return null;
  const next = y * garden.width + x;
  return garden.rocks.includes(next) ? null : next;
}

/** The cells a program visits, ending before the first step it cannot take. */
export function walkGarden(garden: Garden, program: readonly Move[]): number[] {
  let at = garden.start;
  const path = [at];
  for (const move of program) {
    const next = step(garden, at, move);
    if (next === null) break;
    at = next;
    path.push(at);
  }
  return path;
}

/** A shortest program that reaches the flower, or null when the rocks wall it off. */
export function solveGarden(garden: Garden): Move[] | null {
  const found = new Map<number, Move[]>([[garden.start, []]]);
  // A map visits keys in the order they were added, including ones added while it runs.
  for (const [at, program] of found) {
    if (at === garden.flower) return program;
    for (const move of garden.moves) {
      const next = step(garden, at, move);
      if (next !== null && !found.has(next)) found.set(next, [...program, move]);
    }
  }
  return null;
}

/** A solvable garden for a band. The same seed gives the same garden. */
export function makeGarden(band: Band, seed: number): Garden {
  const { width, height, rocks, limit, moves, shortest } = RECIPES[visualBand(band)];
  const random = createRandom(seed);
  const start = width * (height - 1);
  const others = Array.from({ length: width * height }, (_, cell) => cell).filter((cell) => cell !== start);
  // Most draws work. The attempt limit turns an impossible recipe into an error, not a hang.
  for (let attempt = 0; attempt < 1000; attempt += 1) {
    const [flower, ...stones] = random.sample(others, rocks + 1);
    if (flower === undefined) break;
    const garden: Garden = { width, height, start, flower, rocks: stones, limit, moves };
    const length = solveGarden(garden)?.length ?? 0;
    if (length >= shortest && length <= limit) return garden;
  }
  throw new Error(`No solvable garden for ${band}.`);
}

const look = (garden: Garden) => JSON.stringify([garden.flower, garden.rocks.toSorted((a, b) => a - b)]);

/** A seed after this one whose garden looks different, so "New garden" always shows a new one. */
export function nextGardenSeed(band: Band, seed: number): number {
  const before = look(makeGarden(band, seed));
  for (let offset = 1; offset < 1000; offset += 1) {
    const next = (seed + offset) % 2 ** 32;
    if (look(makeGarden(band, next)) !== before) return next;
  }
  throw new Error(`Only one garden for ${band}.`);
}

import { createRandom } from '../../../core/activityKit/random.ts';
import type { Band } from '../../../core/bands.ts';
import { draft as d, type BlockDraft, type MoveDirection } from './program.ts';
import { definePuzzle, type Puzzle } from './puzzle.ts';
import { arrows } from './toolbox.ts';
import { buildProgram } from './validate.ts';

/**
 * Generates fresh robot painter puzzles from a seed and difficulty so children who finish the
 * authored tiers still have new pictures to plan.
 *
 * - `band-3-5`: 2 to 4 arrow blocks (plan layout, no repeats).
 * - `band-6-8`: one repeat block holding 2 or 3 arrow blocks, repeated 2 to 4 times, with
 *   `blockLimit` set so the flat expansion cannot fit.
 */

const DIRS: readonly MoveDirection[] = ['up', 'right', 'down', 'left'];

const STEP: Readonly<Record<MoveDirection, { readonly dx: number; readonly dy: number }>> = {
  up: { dx: 0, dy: -1 },
  right: { dx: 1, dy: 0 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
};

const OPPOSITE: Readonly<Record<MoveDirection, MoveDirection>> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

function puzzleId(prefix: 'randomPlan' | 'randomRepeat', band: Band, difficulty: number, seed: number): string {
  const bandCode = band === 'band-3-5' ? 'B35' : band === 'band-6-8' ? 'B68' : 'B912';
  const diffCode = `D${String(Math.trunc(difficulty))}`;
  const seedCode = seed < 0 ? `Sn${String(Math.abs(Math.trunc(seed)))}` : `S${String(Math.trunc(seed))}`;
  return `${prefix}${bandCode}${diffCode}${seedCode}`;
}

function boundingPath(moves: readonly MoveDirection[]): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  visited: Set<string>;
} {
  let x = 0;
  let y = 0;
  let minX = 0;
  let maxX = 0;
  let minY = 0;
  let maxY = 0;
  const visited = new Set<string>(['0,0']);
  for (const dir of moves) {
    x += STEP[dir].dx;
    y += STEP[dir].dy;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
    visited.add(`${String(x)},${String(y)}`);
  }
  return { minX, maxX, minY, maxY, visited };
}

function makeSimplePuzzle(seed: number, difficulty: number, band: Band): Puzzle {
  const random = createRandom(seed);
  const length = difficulty <= 3 ? 2 : difficulty <= 6 ? 3 : 4;
  const moves: MoveDirection[] = [];
  let x = 0;
  let y = 0;
  const visited = new Set<string>(['0,0']);
  for (let i = 0; i < length; i++) {
    const prev = moves.at(-1);
    const candidates = DIRS.filter((dir) => {
      if (prev !== undefined && dir === OPPOSITE[prev]) return false;
      const nx = x + STEP[dir].dx;
      const ny = y + STEP[dir].dy;
      return !visited.has(`${String(nx)},${String(ny)}`);
    });
    const choice = random.pick(candidates.length > 0 ? candidates : DIRS);
    moves.push(choice);
    x += STEP[choice].dx;
    y += STEP[choice].dy;
    visited.add(`${String(x)},${String(y)}`);
  }
  const bounds = boundingPath(moves);
  const spanX = bounds.maxX - bounds.minX;
  const spanY = bounds.maxY - bounds.minY;
  const canvas = { width: Math.max(5, spanX + 2), height: Math.max(4, spanY + 2) };
  const start = {
    x: Math.floor((canvas.width - spanX) / 2) - bounds.minX,
    y: Math.floor((canvas.height - spanY) / 2) - bounds.minY,
  };
  return definePuzzle({
    id: puzzleId('randomPlan', band, difficulty, seed),
    tier: 'tier-1',
    order: 1,
    kind: 'build',
    canvas,
    start,
    toolbox: arrows(),
    blockLimit: length,
    solution: buildProgram(moves.map((direction): BlockDraft => ({ kind: 'move', direction }))),
  });
}

function makeRepeatPuzzle(seed: number, difficulty: number, band: Band): Puzzle {
  const random = createRandom(seed);
  const bodyLength = difficulty >= 8 ? 3 : 2;
  const count = difficulty <= 4 ? random.int(2, 3) : difficulty <= 7 ? random.int(3, 4) : random.int(2, 3);
  const maxWidth = 10;
  const maxHeight = 7;

  // Draw a non-overlapping motif that drifts cleanly across the paper when repeated.
  let body: MoveDirection[] = ['up', 'right'];
  let bestCount = count;
  for (let attempt = 0; attempt < 40; attempt++) {
    const candidate: MoveDirection[] = [];
    for (let i = 0; i < bodyLength; i++) {
      const prev = candidate.at(-1);
      const choices = prev === undefined ? DIRS : DIRS.filter((dir) => dir !== OPPOSITE[prev]);
      candidate.push(random.pick(choices));
    }
    const last = candidate.at(-1);
    const first = candidate[0];
    if (last !== undefined && first !== undefined && last === OPPOSITE[first]) continue;
    // Must not collapse to zero drift or a single repeated direction (too trivial).
    const dx = candidate.reduce((sum, dir) => sum + STEP[dir].dx, 0);
    const dy = candidate.reduce((sum, dir) => sum + STEP[dir].dy, 0);
    if (dx === 0 && dy === 0) continue;
    if (new Set(candidate).size < 2) continue;

    const expanded = Array.from({ length: count }, () => candidate).flat();
    const bounds = boundingPath(expanded);
    if (bounds.maxX - bounds.minX <= maxWidth && bounds.maxY - bounds.minY <= maxHeight) {
      body = candidate;
      bestCount = count;
      break;
    }
  }

  const expanded = Array.from({ length: bestCount }, () => body).flat();
  const bounds = boundingPath(expanded);
  const spanX = bounds.maxX - bounds.minX;
  const spanY = bounds.maxY - bounds.minY;
  const canvas = { width: Math.max(8, spanX + 2), height: Math.max(5, spanY + 2) };
  const start = {
    x: Math.floor((canvas.width - spanX) / 2) - bounds.minX,
    y: Math.floor((canvas.height - spanY) / 2) - bounds.minY,
  };
  // Ensure blockLimit fits the repeat program (1 + bodyLength) and is strictly below the flat arrow count.
  const blockLimit = Math.min(1 + body.length, body.length * bestCount - 1);
  return definePuzzle({
    id: puzzleId('randomRepeat', band, difficulty, seed),
    tier: 'tier-2',
    order: 1,
    kind: 'build',
    canvas,
    start,
    toolbox: [...arrows(), { kind: 'repeat' }],
    blockLimit,
    solution: buildProgram([
      d.repeat(
        bestCount,
        body.map((direction): BlockDraft => ({ kind: 'move', direction })),
      ),
    ]),
  });
}

/** Generates a solvable robot puzzle matching the child's age band and difficulty. */
export function generateRandomRobotPuzzle(seed: number, difficulty: number, band: Band): Puzzle {
  if (band === 'band-3-5') return makeSimplePuzzle(seed, difficulty, band);
  return makeRepeatPuzzle(seed, difficulty, band);
}

import { createRandom, type Random } from '../../../core/activityKit/random.ts';
import type { Band } from '../../../core/bands.ts';
import { runProgram } from './interpreter.ts';
import {
  draft as d,
  type BlockDraft,
  type MoveDirection,
  type PenColor,
  type SizeDelta,
  type TurnAngle,
} from './program.ts';
import { definePuzzle, type Puzzle } from './puzzle.ts';
import { arrows, colors, pen, turns, type ToolboxItem } from './toolbox.ts';
import { buildProgram, type ValidProgram } from './validate.ts';

/**
 * Generates fresh robot painter puzzles from a seed, difficulty, and content band so children
 * have real steps between levels across every band:
 *
 * - `band-3-5` (1..5): 2-arrow L, 3-arrow 1-turn, 3-arrow 2-turn, 4-arrow winding, 5-arrow winding.
 * - `band-6-8` (1..6): 2-step repeat (2-3x), 2-step repeat (3-4x), two-color repeat,
 *   3-step repeat (2x), 3-step repeat (3-4x), dashed pen-up repeat.
 * - `band-9-12` (1..8, past 9..10): turtle polygons, higher polygons, star polygons, nested loops,
 *   nested polygon flowers, spaced polygon rows, 90° size spirals, angled size spirals,
 *   two-color size spirals (past 9), and nested-loop size patterns (past 10).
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

const PALETTE: readonly PenColor[] = ['blue', 'red', 'green', 'orange', 'purple'];

function puzzleId(
  prefix: 'randomPlan' | 'randomRepeat' | 'randomTurtle',
  band: Band,
  difficulty: number,
  seed: number,
): string {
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

function countTurns(moves: readonly MoveDirection[]): number {
  let count = 0;
  for (let i = 1; i < moves.length; i++) {
    if (moves[i] !== moves[i - 1]) count++;
  }
  return count;
}

function makeSimplePuzzle(seed: number, difficulty: number, band: Band): Puzzle {
  const random = createRandom(seed);
  const clamped = Math.min(5, Math.max(1, Math.trunc(difficulty)));
  // Real distinct step at every level 1..5:
  // 1: 2 arrows, 1 turn; 2: 3 arrows, 1 turn; 3: 3 arrows, 2 turns; 4: 4 arrows, >=2 turns; 5: 5 arrows, >=2 turns.
  const length = clamped === 1 ? 2 : clamped <= 3 ? 3 : clamped === 4 ? 4 : 5;
  const wantedExactTurns = clamped <= 2 ? 1 : clamped === 3 ? 2 : null;
  const minTurns = clamped >= 4 ? 2 : 1;

  let chosen: MoveDirection[] = ['up', 'right'];
  for (let attempt = 0; attempt < 80; attempt++) {
    const moves: MoveDirection[] = [];
    let x = 0;
    let y = 0;
    const visited = new Set<string>(['0,0']);
    let ok = true;
    for (let i = 0; i < length; i++) {
      const prev = moves.at(-1);
      const candidates = DIRS.filter((dir) => {
        if (prev !== undefined && dir === OPPOSITE[prev]) return false;
        const nx = x + STEP[dir].dx;
        const ny = y + STEP[dir].dy;
        return !visited.has(`${String(nx)},${String(ny)}`);
      });
      if (candidates.length === 0) {
        ok = false;
        break;
      }
      const choice = random.pick(candidates);
      moves.push(choice);
      x += STEP[choice].dx;
      y += STEP[choice].dy;
      visited.add(`${String(x)},${String(y)}`);
    }
    if (!ok) continue;
    const turnsMade = countTurns(moves);
    if (wantedExactTurns !== null ? turnsMade !== wantedExactTurns : turnsMade < minTurns) continue;
    chosen = moves;
    break;
  }

  const bounds = boundingPath(chosen);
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
    blockLimit: chosen.length,
    solution: buildProgram(chosen.map((direction): BlockDraft => ({ kind: 'move', direction }))),
  });
}

function pickDriftMotif(random: Random, bodyLength: number, count: number, maxWidth: number, maxHeight: number) {
  let body: MoveDirection[] = bodyLength === 2 ? ['up', 'right'] : ['up', 'right', 'right'];
  for (let attempt = 0; attempt < 50; attempt++) {
    const candidate: MoveDirection[] = [];
    for (let i = 0; i < bodyLength; i++) {
      const prev = candidate.at(-1);
      const choices = prev === undefined ? DIRS : DIRS.filter((dir) => dir !== OPPOSITE[prev]);
      candidate.push(random.pick(choices));
    }
    const last = candidate.at(-1);
    const first = candidate[0];
    if (last !== undefined && first !== undefined && last === OPPOSITE[first]) continue;
    const dx = candidate.reduce((sum, dir) => sum + STEP[dir].dx, 0);
    const dy = candidate.reduce((sum, dir) => sum + STEP[dir].dy, 0);
    if (dx === 0 && dy === 0) continue;
    if (new Set(candidate).size < 2) continue;

    const expanded = Array.from({ length: count }, () => candidate).flat();
    const bounds = boundingPath(expanded);
    if (bounds.maxX - bounds.minX <= maxWidth && bounds.maxY - bounds.minY <= maxHeight) {
      body = candidate;
      break;
    }
  }
  return body;
}

function makeRepeatPuzzle(seed: number, difficulty: number, band: Band): Puzzle {
  const random = createRandom(seed);
  const clamped = Math.min(6, Math.max(1, Math.trunc(difficulty)));
  const maxWidth = 10;
  const maxHeight = 7;

  // Level 6: dashed pen-up repeat (disconnected ink segments).
  if (clamped === 6) {
    const axis = random.pick(['right', 'left', 'up', 'down'] as const);
    const count = random.int(3, 4);
    const stepMoves = Array.from({ length: count * 2 }, () => axis);
    const bounds = boundingPath(stepMoves);
    const spanX = bounds.maxX - bounds.minX;
    const spanY = bounds.maxY - bounds.minY;
    const canvas = { width: Math.max(8, spanX + 2), height: Math.max(5, spanY + 2) };
    const start = {
      x: Math.floor((canvas.width - spanX) / 2) - bounds.minX,
      y: Math.floor((canvas.height - spanY) / 2) - bounds.minY,
    };
    return definePuzzle({
      id: puzzleId('randomRepeat', band, difficulty, seed),
      tier: 'tier-2',
      order: 1,
      kind: 'build',
      canvas,
      start,
      toolbox: [...arrows(), { kind: 'repeat' }, ...pen()],
      blockLimit: 5,
      solution: buildProgram([
        d.repeat(count, [{ kind: 'move', direction: axis }, d.penUp(), { kind: 'move', direction: axis }, d.penDown()]),
      ]),
    });
  }

  // Level 3: two-color alternating repeat.
  if (clamped === 3) {
    const count = random.int(2, 3);
    const body = pickDriftMotif(random, 2, count, maxWidth, maxHeight);
    const [firstDir, secondDir] = body;
    const c1 = random.pick(PALETTE);
    const c2 = random.pick(PALETTE.filter((c) => c !== c1));
    const expanded = Array.from({ length: count }, () => body).flat();
    const bounds = boundingPath(expanded);
    const spanX = bounds.maxX - bounds.minX;
    const spanY = bounds.maxY - bounds.minY;
    const canvas = { width: Math.max(8, spanX + 2), height: Math.max(5, spanY + 2) };
    const start = {
      x: Math.floor((canvas.width - spanX) / 2) - bounds.minX,
      y: Math.floor((canvas.height - spanY) / 2) - bounds.minY,
    };
    return definePuzzle({
      id: puzzleId('randomRepeat', band, difficulty, seed),
      tier: 'tier-2',
      order: 1,
      kind: 'build',
      canvas,
      start,
      toolbox: [...arrows(), { kind: 'repeat' }, ...colors(c1, c2)],
      blockLimit: 5,
      solution: buildProgram([
        d.repeat(count, [
          d.color(c1),
          { kind: 'move', direction: firstDir ?? 'up' },
          d.color(c2),
          { kind: 'move', direction: secondDir ?? 'right' },
        ]),
      ]),
    });
  }

  // Levels 1, 2, 4, 5: distinct body length and repeat count ranges.
  const bodyLength = clamped >= 4 ? 3 : 2;
  const count = clamped === 1 ? 2 : clamped === 2 ? random.int(3, 4) : clamped === 4 ? 2 : random.int(3, 4);
  const body = pickDriftMotif(random, bodyLength, count, maxWidth, maxHeight);
  const expanded = Array.from({ length: count }, () => body).flat();
  const bounds = boundingPath(expanded);
  const spanX = bounds.maxX - bounds.minX;
  const spanY = bounds.maxY - bounds.minY;
  const canvas = { width: Math.max(8, spanX + 2), height: Math.max(5, spanY + 2) };
  const start = {
    x: Math.floor((canvas.width - spanX) / 2) - bounds.minX,
    y: Math.floor((canvas.height - spanY) / 2) - bounds.minY,
  };
  const blockLimit = Math.min(1 + body.length, body.length * count - 1);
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
        count,
        body.map((direction): BlockDraft => ({ kind: 'move', direction })),
      ),
    ]),
  });
}

/** Measures a turtle program on a large scratch canvas and returns a tight, centered canvas + start. */
function fitTurtleCanvas(solution: ValidProgram, heading: number, startColor: PenColor = 'blue') {
  const origin = { x: 50, y: 50 };
  const dry = runProgram(solution, {
    canvas: { width: 100, height: 100 },
    start: { ...origin, heading, penDown: true, color: startColor },
  });
  let minX = origin.x;
  let maxX = origin.x;
  let minY = origin.y;
  let maxY = origin.y;
  for (const seg of dry.segments) {
    minX = Math.min(minX, seg.from.x, seg.to.x);
    maxX = Math.max(maxX, seg.from.x, seg.to.x);
    minY = Math.min(minY, seg.from.y, seg.to.y);
    maxY = Math.max(maxY, seg.from.y, seg.to.y);
  }
  const pad = 2;
  const minXi = Math.floor(minX) - pad;
  const maxXi = Math.ceil(maxX) + pad;
  const minYi = Math.floor(minY) - pad;
  const maxYi = Math.ceil(maxY) + pad;
  const width = Math.max(12, maxXi - minXi);
  const height = Math.max(10, maxYi - minYi);
  const shiftX = Math.floor((width - (maxXi - minXi)) / 2) - minXi;
  const shiftY = Math.floor((height - (maxYi - minYi)) / 2) - minYi;
  return {
    canvas: { width, height },
    start: { x: origin.x + shiftX, y: origin.y + shiftY, heading, color: startColor },
  };
}

function turnDraft(dir: 'left' | 'right', angle: TurnAngle): BlockDraft {
  return dir === 'right' ? d.turnRight(angle) : d.turnLeft(angle);
}

function makeTurtlePuzzle(seed: number, difficulty: number, band: Band): Puzzle {
  const random = createRandom(seed);
  const clamped = Math.min(10, Math.max(1, Math.trunc(difficulty)));
  const turnDir = random.pick(['left', 'right'] as const);
  const heading = random.pick([0, 90, 180, 270] as const);
  const mainColor = random.pick(PALETTE);
  const secondColor = random.pick(PALETTE.filter((c) => c !== mainColor));

  let solution: ValidProgram;
  let toolbox: ToolboxItem[];
  let blockLimit: number;
  let startColor: PenColor = mainColor;

  if (clamped === 1) {
    // Level 1: square (90°) or triangle (120°) with one repeat.
    const shape = random.pick([
      { sides: 4, angle: 90 as TurnAngle },
      { sides: 3, angle: 120 as TurnAngle },
    ]);
    const side = random.int(3, 5);
    solution = buildProgram([d.repeat(shape.sides, [d.forward(side), turnDraft(turnDir, shape.angle)])]);
    toolbox = [{ kind: 'forward', distances: [2, 3, 4, 5, 6] }, ...turns([90, 120]), { kind: 'repeat' }];
    blockLimit = 3;
  } else if (clamped === 2) {
    // Level 2: pentagon (72°), hexagon (60°), or octagon (45°) with a color block.
    const shape = random.pick([
      { sides: 5, angle: 72 as TurnAngle, sideMax: 4 },
      { sides: 6, angle: 60 as TurnAngle, sideMax: 4 },
      { sides: 8, angle: 45 as TurnAngle, sideMax: 3 },
    ]);
    const side = random.int(2, shape.sideMax);
    startColor = 'blue';
    const penColor = mainColor === 'blue' ? secondColor : mainColor;
    solution = buildProgram([
      d.color(penColor),
      d.repeat(shape.sides, [d.forward(side), turnDraft(turnDir, shape.angle)]),
    ]);
    toolbox = [
      { kind: 'forward', distances: [2, 3, 4, 5] },
      ...turns([45, 60, 72, 90]),
      { kind: 'repeat' },
      ...colors(penColor, 'blue'),
    ];
    blockLimit = 4;
  } else if (clamped === 3) {
    // Level 3: star polygons (144° 5-point star or 135° 8-point star).
    const star = random.pick([
      { points: 5, angle: 144 as TurnAngle, side: random.int(5, 7) },
      { points: 8, angle: 135 as TurnAngle, side: random.int(5, 6) },
    ]);
    solution = buildProgram([d.repeat(star.points, [d.forward(star.side), turnDraft(turnDir, star.angle)])]);
    toolbox = [{ kind: 'forward', distances: [4, 5, 6, 7] }, ...turns([120, 135, 144]), { kind: 'repeat' }];
    blockLimit = 3;
  } else if (clamped === 4) {
    // Level 4: nested loop — rotated pinwheel of 4 squares or 3 triangles.
    const kind = random.pick([
      { outer: 4, outerAngle: 90 as TurnAngle, inner: 4, innerAngle: 90 as TurnAngle, side: random.int(3, 4) },
      { outer: 3, outerAngle: 120 as TurnAngle, inner: 3, innerAngle: 120 as TurnAngle, side: random.int(3, 5) },
    ]);
    solution = buildProgram([
      d.repeat(kind.outer, [
        d.repeat(kind.inner, [d.forward(kind.side), turnDraft(turnDir, kind.innerAngle)]),
        turnDraft(turnDir, kind.outerAngle),
      ]),
    ]);
    toolbox = [{ kind: 'forward', distances: [2, 3, 4, 5] }, ...turns([90, 120]), { kind: 'repeat' }];
    blockLimit = 5;
  } else if (clamped === 5) {
    // Level 5: nested loop — flower of 6 or 8 rotated shapes with color.
    const kind = random.pick([
      { outer: 6, outerAngle: 60 as TurnAngle, inner: 4, innerAngle: 90 as TurnAngle, side: random.int(3, 4) },
      { outer: 8, outerAngle: 45 as TurnAngle, inner: 4, innerAngle: 90 as TurnAngle, side: random.int(3, 4) },
      { outer: 6, outerAngle: 60 as TurnAngle, inner: 3, innerAngle: 120 as TurnAngle, side: random.int(3, 5) },
    ]);
    startColor = 'blue';
    const penColor = mainColor === 'blue' ? secondColor : mainColor;
    solution = buildProgram([
      d.color(penColor),
      d.repeat(kind.outer, [
        d.repeat(kind.inner, [d.forward(kind.side), turnDraft(turnDir, kind.innerAngle)]),
        turnDraft(turnDir, kind.outerAngle),
      ]),
    ]);
    toolbox = [
      { kind: 'forward', distances: [2, 3, 4, 5] },
      ...turns([45, 60, 90, 120]),
      { kind: 'repeat' },
      ...colors(penColor, 'blue'),
    ];
    blockLimit = 6;
  } else if (clamped === 6) {
    // Level 6: nested loop with pen-up — row of 3 spaced squares.
    const side = random.int(2, 3);
    const jump = side + 1;
    const count = random.int(3, 4);
    solution = buildProgram([
      d.repeat(count, [
        d.repeat(4, [d.forward(side), d.turnRight(90)]),
        d.penUp(),
        d.turnRight(90),
        d.forward(jump),
        d.turnLeft(90),
        d.penDown(),
      ]),
    ]);
    toolbox = [{ kind: 'forward', distances: [2, 3, 4] }, ...turns([90]), { kind: 'repeat' }, ...pen()];
    blockLimit = 9;
  } else if (clamped === 7) {
    // Level 7: size variable — 90° growing square spiral.
    const initial = random.int(1, 2);
    const delta: SizeDelta = random.pick([1, 2] as const);
    const sides = delta === 1 ? random.int(6, 8) : random.int(5, 6);
    solution = buildProgram([
      d.setSize(initial),
      d.repeat(sides, [d.forwardSize(), turnDraft(turnDir, 90), d.changeSize(delta)]),
    ]);
    toolbox = [
      { kind: 'forward-size' },
      { kind: 'set-size', values: [1, 2, 3] },
      { kind: 'change-size', deltas: [1, 2] },
      ...turns([90]),
      { kind: 'repeat' },
    ];
    blockLimit = 5;
  } else if (clamped === 8) {
    // Level 8: size variable — 120° triangle or 60° hexagon spiral with color.
    const angle: TurnAngle = random.pick([60, 120] as const);
    const initial = random.int(1, 2);
    const sides = angle === 120 ? random.int(6, 8) : random.int(6, 7);
    startColor = 'blue';
    const penColor = mainColor === 'blue' ? secondColor : mainColor;
    solution = buildProgram([
      d.color(penColor),
      d.setSize(initial),
      d.repeat(sides, [d.forwardSize(), turnDraft(turnDir, angle), d.changeSize(1)]),
    ]);
    toolbox = [
      { kind: 'forward-size' },
      { kind: 'set-size', values: [1, 2, 3] },
      { kind: 'change-size', deltas: [1, 2] },
      ...turns([60, 90, 120]),
      { kind: 'repeat' },
      ...colors(penColor, 'blue'),
    ];
    blockLimit = 6;
  } else if (clamped === 9) {
    // Level 9 (past): two-color growing spiral.
    const initial = random.int(1, 2);
    const pairs = random.int(3, 4);
    solution = buildProgram([
      d.setSize(initial),
      d.repeat(pairs, [
        d.color(mainColor),
        d.forwardSize(),
        turnDraft(turnDir, 90),
        d.changeSize(1),
        d.color(secondColor),
        d.forwardSize(),
        turnDraft(turnDir, 90),
        d.changeSize(1),
      ]),
    ]);
    toolbox = [
      { kind: 'forward-size' },
      { kind: 'set-size', values: [1, 2, 3] },
      { kind: 'change-size', deltas: [1, 2] },
      ...turns([90]),
      { kind: 'repeat' },
      ...colors(mainColor, secondColor),
    ];
    blockLimit = 10;
  } else {
    // Level 10 (past): nested loop + size — growing nested squares or triangles.
    const shape = random.pick([
      { sides: 4, angle: 90 as TurnAngle, delta: 2 as SizeDelta },
      { sides: 3, angle: 120 as TurnAngle, delta: 2 as SizeDelta },
    ]);
    const initial = random.int(2, 3);
    const rings = random.int(3, 4);
    startColor = 'blue';
    const penColor = mainColor === 'blue' ? secondColor : mainColor;
    solution = buildProgram([
      d.color(penColor),
      d.setSize(initial),
      d.repeat(rings, [
        d.repeat(shape.sides, [d.forwardSize(), turnDraft(turnDir, shape.angle)]),
        d.changeSize(shape.delta),
      ]),
    ]);
    toolbox = [
      { kind: 'forward-size' },
      { kind: 'set-size', values: [1, 2, 3, 4] },
      { kind: 'change-size', deltas: [1, 2, 3] },
      ...turns([90, 120]),
      { kind: 'repeat' },
      ...colors(penColor, 'blue'),
    ];
    blockLimit = 7;
  }

  const fit = fitTurtleCanvas(solution, heading, startColor);
  return definePuzzle({
    id: puzzleId('randomTurtle', band, difficulty, seed),
    tier: 'tier-3',
    order: 1,
    kind: 'build',
    canvas: fit.canvas,
    start: fit.start,
    toolbox,
    blockLimit,
    solution,
  });
}

/** Generates a solvable robot puzzle matching the content band and difficulty. */
export function generateRandomRobotPuzzle(seed: number, difficulty: number, band: Band): Puzzle {
  if (band === 'band-3-5') return makeSimplePuzzle(seed, difficulty, band);
  if (band === 'band-6-8') return makeRepeatPuzzle(seed, difficulty, band);
  return makeTurtlePuzzle(seed, difficulty, band);
}

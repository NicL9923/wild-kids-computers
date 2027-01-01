import type { Band } from '../../../core/bands.ts';
import { canonicalDrawing, compareDrawings, sameDrawing, type WrongColor } from './drawing.ts';
import {
  insideCanvas,
  normalizeHeading,
  samePoint,
  TOLERANCE,
  type Canvas,
  type Point,
  type Segment,
} from './geometry.ts';
import { runProgram, stepProgram, type RobotState, type RunResult, type RunStep, type World } from './interpreter.ts';
import { toDraft, type BlockDraft, type PenColor } from './program.ts';
import { checkFit, type ToolboxItem } from './toolbox.ts';
import type { ValidProgram } from './validate.ts';

export const TIERS = ['tier-1', 'tier-2', 'tier-3'] as const;
export type Tier = (typeof TIERS)[number];

/** The band each tier serves. Each tier is one sequence activity. */
export const TIER_BANDS: Readonly<Record<Tier, Band>> = {
  'tier-1': 'band-3-5',
  'tier-2': 'band-6-8',
  'tier-3': 'band-9-12',
};

/**
 * - `direct`: each arrow the child presses runs at once. The program is the list of presses.
 *   The child reaches the place where the reference ends, and the trail may wander.
 * - `build`: the child builds a program, then runs it. The picture must match.
 * - `fix`: like build, but the puzzle starts with a program that has one wrong block (or a pair swapped).
 * - `order`: scrambled program — all the right blocks are already there in the wrong order.
 * - `predict`: predict then run — read the program, pick where the robot will stop or which drawing it makes, then press go.
 */
type PuzzleKind = 'direct' | 'build' | 'fix' | 'order' | 'predict';

export const PUZZLE_INTROS = [
  'repeat',
  'repeat-pair',
  'pen',
  'color',
  'turtle',
  'outside-corner',
  'nested-repeat',
  'one-step',
  'size',
  'fix-swapped',
] as const;
export type PuzzleIntro = (typeof PUZZLE_INTROS)[number];

/** Prediction challenge configuration for a `predict` puzzle. */
type PredictSpec =
  /** The child taps which spot on the paper the robot will stop at. */
  | { readonly kind: 'spot'; readonly spots: readonly Point[] }
  /** The child picks which of two drawings the program will make. */
  | { readonly kind: 'drawing'; readonly decoy: ValidProgram; readonly correctFirst?: boolean };

/** Computed prediction challenge stored on a `Puzzle`. */
type PuzzlePredict =
  | { readonly kind: 'spot'; readonly spots: readonly Point[] }
  | { readonly kind: 'drawing'; readonly decoyTarget: readonly Segment[]; readonly correctFirst: boolean };

export interface PuzzleSpec {
  /** camelCase, the same as the file name. */
  readonly id: string;
  readonly tier: Tier;
  /** Position within the tier, easiest first. */
  readonly order: number;
  readonly kind: PuzzleKind;
  /** Optional first-time explanation of a new block, spoken first and kept by replay. */
  readonly intro?: PuzzleIntro;
  readonly canvas: Canvas;
  readonly start: {
    readonly x: number;
    readonly y: number;
    /** Whole degrees clockwise from up. Defaults to 0, facing up. */
    readonly heading?: number;
    readonly color?: PenColor;
  };
  readonly toolbox: readonly ToolboxItem[];
  /** The most blocks the program may hold. A limit, never a score. */
  readonly blockLimit: number;
  /** One correct program. The target picture is what it draws. */
  readonly solution: ValidProgram;
  readonly startingProgram?: ValidProgram;
  /** Required when `kind === 'predict'`: spot or two-drawing prediction. */
  readonly predict?: PredictSpec;
  /** For build and fix: the robot must also finish where the solution finishes. */
  readonly mustEndAtFinish?: boolean;
}

type PuzzleGoal =
  /** Solved when the robot stands at `at`, whatever it drew on the way. */
  | { readonly kind: 'reach'; readonly at: Point }
  /** Solved when the picture matches `target`, and the robot ends at `end` when that is set. */
  | { readonly kind: 'picture'; readonly end: Point | null };

export interface Puzzle extends Omit<PuzzleSpec, 'start' | 'mustEndAtFinish' | 'predict'> {
  readonly world: World;
  /** The canonical picture the solution draws. A screen shows it as the faint guide. */
  readonly target: readonly Segment[];
  /** Where the solution finishes. A screen can mark it, such as with a flower to reach. */
  readonly finish: Point;
  readonly goal: PuzzleGoal;
  readonly predict?: PuzzlePredict;
}

/**
 * A direct puzzle has no program grid, so its limit only stops a press log from growing
 * without end. A child who wanders that far can start over.
 */
export const DIRECT_PRESS_LIMIT = 60;

const PUZZLE_ID = /^[a-z][a-zA-Z0-9]*$/;

function fail(id: string, problem: string): never {
  throw new Error(`Puzzle "${id}": ${problem}`);
}

/** Flattens every leaf/container block signature in a draft list so two multisets can be compared. */
function blockSignatures(blocks: readonly BlockDraft[]): string[] {
  const out: string[] = [];
  const walk = (list: readonly BlockDraft[]) => {
    for (const block of list) {
      if (block.kind === 'repeat') {
        out.push(`repeat:${String(block.count)}`);
        walk(block.body);
      } else if (block.kind === 'repeat-until') {
        out.push(`repeat-until:${block.condition}`);
        walk(block.body);
      } else if (block.kind === 'if') {
        out.push(`if:${block.condition}`);
        walk(block.body);
      } else if (block.kind === 'if-else') {
        out.push(`if-else:${block.condition}`);
        walk(block.body);
        walk(block.elseBody);
      } else {
        out.push(JSON.stringify(block));
      }
    }
  };
  walk(blocks);
  return out.toSorted((a, b) => a.localeCompare(b));
}

/**
 * Checks an authored puzzle and computes its target by running the solution, so a puzzle
 * cannot be unsolvable. Throws on a mistake, which the puzzle tests catch at import.
 */
export function definePuzzle(spec: PuzzleSpec): Puzzle {
  const { id, canvas } = spec;
  if (!PUZZLE_ID.test(id)) fail(id, 'the id must be camelCase');
  if (!Number.isInteger(spec.order) || spec.order < 1) fail(id, 'the order must be a whole number from 1');
  if (!Number.isInteger(canvas.width) || !Number.isInteger(canvas.height) || canvas.width < 1 || canvas.height < 1) {
    fail(id, 'the canvas must be at least one whole unit each way');
  }
  const heading = spec.start.heading ?? 0;
  if (!Number.isInteger(heading)) fail(id, 'the start heading must be whole degrees');
  const start: RobotState = {
    x: spec.start.x,
    y: spec.start.y,
    heading: normalizeHeading(heading),
    penDown: true,
    color: spec.start.color ?? 'blue',
  };
  if (!insideCanvas(start, canvas)) fail(id, 'the robot must start on the canvas');

  for (const [name, program] of [
    ['solution', spec.solution],
    ['starting program', spec.startingProgram],
  ] as const) {
    if (program === undefined) continue;
    const issues = checkFit(program, spec.toolbox, spec.blockLimit);
    if (issues.length > 0) fail(id, `the ${name} does not fit: ${JSON.stringify(issues)}`);
  }
  if (spec.kind === 'fix' && spec.startingProgram === undefined) fail(id, 'a fix puzzle needs a starting program');
  if (spec.kind === 'order') {
    if (spec.startingProgram === undefined) fail(id, 'an order puzzle needs a starting program');
    const solSig = blockSignatures(toDraft(spec.solution).blocks);
    const startSig = blockSignatures(toDraft(spec.startingProgram).blocks);
    if (JSON.stringify(solSig) !== JSON.stringify(startSig)) {
      fail(id, 'an order puzzle starting program must hold the exact same blocks as its solution');
    }
  }
  if (spec.kind === 'predict' && spec.predict === undefined) {
    fail(id, 'a predict puzzle needs a predict configuration');
  }
  if (spec.kind !== 'predict' && spec.predict !== undefined) {
    fail(id, 'only predict puzzles may set predict');
  }
  if (spec.kind === 'direct') {
    if (spec.startingProgram !== undefined) fail(id, 'a direct puzzle starts empty');
    if (spec.toolbox.some((item) => item.kind !== 'move')) fail(id, 'a direct puzzle offers only arrows');
    if (spec.mustEndAtFinish !== undefined) fail(id, 'a direct puzzle always ends at the finish');
  }

  const world: World = { canvas, start };
  const reference = runProgram(spec.solution, world);
  if (reference.outcome !== 'finished') fail(id, 'the solution reaches the step cap');
  if (reference.bumps.length > 0) fail(id, 'the solution bumps into an edge');
  const target = canonicalDrawing(reference.segments);
  if (target.length === 0) fail(id, 'the solution draws nothing');

  const finish = { x: reference.robot.x, y: reference.robot.y };
  let predict: PuzzlePredict | undefined;
  if (spec.predict !== undefined) {
    if (spec.predict.kind === 'spot') {
      const { spots } = spec.predict;
      if (spots.length < 3) fail(id, 'a spot prediction needs at least 3 spots');
      for (const [i, spot] of spots.entries()) {
        if (!insideCanvas(spot, canvas)) fail(id, 'every prediction spot must lie on the canvas');
        for (let j = i + 1; j < spots.length; j++) {
          const other = spots[j];
          if (other !== undefined && samePoint(spot, other)) fail(id, 'prediction spots must be distinct');
        }
      }
      if (!spots.some((spot) => samePoint(spot, finish))) {
        fail(id, 'prediction spots must include the robot finish point');
      }
      predict = { kind: 'spot', spots };
    } else {
      const decoyRun = runProgram(spec.predict.decoy, world);
      if (decoyRun.outcome !== 'finished') fail(id, 'the prediction decoy reaches the step cap');
      if (decoyRun.bumps.length > 0) fail(id, 'the prediction decoy bumps into an edge');
      const decoyTarget = canonicalDrawing(decoyRun.segments);
      if (decoyTarget.length === 0) fail(id, 'the prediction decoy draws nothing');
      if (sameDrawing(target, decoyTarget)) fail(id, 'the prediction decoy must draw a different picture');
      predict = { kind: 'drawing', decoyTarget, correctFirst: spec.predict.correctFirst ?? true };
    }
  }

  const { start: _start, mustEndAtFinish, predict: _predict, ...rest } = spec;
  return {
    ...rest,
    ...(spec.kind === 'predict' && spec.startingProgram === undefined ? { startingProgram: spec.solution } : {}),
    ...(predict !== undefined ? { predict } : {}),
    world,
    target,
    finish,
    goal:
      spec.kind === 'direct'
        ? { kind: 'reach', at: finish }
        : { kind: 'picture', end: mustEndAtFinish === true ? finish : null },
  };
}

export function runPuzzle(puzzle: Puzzle, program: ValidProgram): RunResult {
  return runProgram(program, puzzle.world);
}

export function stepPuzzle(puzzle: Puzzle, program: ValidProgram): Generator<RunStep, RunResult> {
  return stepProgram(program, puzzle.world);
}

/**
 * Whether a robot at `from` can still reach a direct puzzle's goal using only the arrow moves in
 * `puzzle.toolbox`. Always true for non-direct puzzles.
 */
export function canReachGoal(puzzle: Puzzle, from: Point): boolean {
  if (puzzle.goal.kind !== 'reach') return true;
  const dx = puzzle.goal.at.x - from.x;
  const dy = puzzle.goal.at.y - from.y;
  const has = (direction: 'up' | 'down' | 'left' | 'right') =>
    puzzle.toolbox.some((item) => item.kind === 'move' && item.direction === direction);
  if (dx > TOLERANCE && !has('right')) return false;
  if (dx < -TOLERANCE && !has('left')) return false;
  if (dy > TOLERANCE && !has('down')) return false;
  if (dy < -TOLERANCE && !has('up')) return false;
  return true;
}

/**
 * A neutral note a screen can speak and show. Each one says what is different, never that
 * the child did badly. Geometry is in canvas units so a screen can point at the place.
 */
export type Hint =
  /** A repeat-until loop ran too many times without reaching its stop condition. */
  | { readonly kind: 'until-limit' }
  /** The robot stopped at the step cap with blocks still to run. */
  | { readonly kind: 'step-limit' }
  /** A move would have left the canvas or hit a rock, so the robot stayed put. */
  | { readonly kind: 'bumped'; readonly blockIds: readonly string[]; readonly hit?: 'edge' | 'rock' }
  /** Direct puzzles: the robot has not reached the place yet. */
  | { readonly kind: 'not-there-yet'; readonly at: Point; readonly goal: Point }
  | { readonly kind: 'nothing-drawn' }
  /** The robot moved only with the pen up. */
  | { readonly kind: 'pen-up' }
  /** A called block has nothing inside it yet. */
  | { readonly kind: 'empty-definition' }
  /** The program has blocks, but none of them moved the robot. */
  | { readonly kind: 'did-not-move' }
  | { readonly kind: 'wrong-color'; readonly stretches: readonly WrongColor[] }
  | { readonly kind: 'missing-line'; readonly segments: readonly Segment[] }
  | { readonly kind: 'extra-line'; readonly segments: readonly Segment[] }
  /** The picture matches, and the robot should finish somewhere else. */
  | { readonly kind: 'wrong-end'; readonly at: Point; readonly goal: Point };

export type CheckResult = { readonly solved: true } | { readonly solved: false; readonly hints: readonly Hint[] };

/** Why a run left the paper blank, said as what is missing. */
export function whyBlank(
  run: RunResult,
): Extract<Hint, { kind: 'nothing-drawn' | 'empty-definition' | 'pen-up' | 'did-not-move' }> {
  if (run.emptyCalls > 0) return { kind: 'empty-definition' };
  if (run.penUpMoves > 0) return { kind: 'pen-up' };
  // A bump says its own hint first, so what is left is a program that never moved.
  if (run.steps > 0 && run.bumps.length === 0) return { kind: 'did-not-move' };
  return { kind: 'nothing-drawn' };
}

/**
 * Whether a run solves the puzzle. Any correct program counts the same as the reference,
 * however long it is. Hints come in the order a screen should say them: first what stopped
 * the robot, then what the picture lacks or has too much of.
 */
export function checkRun(puzzle: Puzzle, run: RunResult): CheckResult {
  const at = { x: run.robot.x, y: run.robot.y };
  const hints: Hint[] = [];
  if (run.hitUntilLimit === true) hints.push({ kind: 'until-limit' });
  else if (run.outcome === 'step-limit') hints.push({ kind: 'step-limit' });

  if (puzzle.goal.kind === 'reach') {
    // Each press of a direct puzzle is final, so standing on the place is enough.
    if (samePoint(at, puzzle.goal.at)) return { solved: true };
    if (run.bumps.length > 0) {
      hints.push({
        kind: 'bumped',
        blockIds: run.bumps.map((bump) => bump.blockId),
        hit: run.bumps.some((bump) => bump.reason === 'rock') ? 'rock' : 'edge',
      });
    }
    hints.push({ kind: 'not-there-yet', at, goal: puzzle.goal.at });
    return { solved: false, hints };
  }

  const difference = compareDrawings(run.segments, puzzle.target);
  const pictureHints: Hint[] = [];
  if (run.segments.length === 0) pictureHints.push(whyBlank(run));
  else {
    if (difference.wrongColor.length > 0) pictureHints.push({ kind: 'wrong-color', stretches: difference.wrongColor });
    if (difference.missing.length > 0) pictureHints.push({ kind: 'missing-line', segments: difference.missing });
    if (difference.extra.length > 0) pictureHints.push({ kind: 'extra-line', segments: difference.extra });
  }
  const end = puzzle.goal.end;
  if (pictureHints.length === 0 && end !== null && !samePoint(at, end)) {
    pictureHints.push({ kind: 'wrong-end', at, goal: end });
  }
  if (hints.length === 0 && pictureHints.length === 0) return { solved: true };
  if (run.bumps.length > 0) {
    hints.push({
      kind: 'bumped',
      blockIds: run.bumps.map((bump) => bump.blockId),
      hit: run.bumps.some((bump) => bump.reason === 'rock') ? 'rock' : 'edge',
    });
  }
  return { solved: false, hints: [...hints, ...pictureHints] };
}

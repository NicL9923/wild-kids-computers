import { samePoint, type Canvas, type Point, type Segment } from './geometry.ts';
import { runProgram, type RobotState, type RunResult, type World } from './interpreter.ts';
import type { ToolboxItem } from './toolbox.ts';
import { checkFit } from './toolbox.ts';
import type { ValidProgram } from './validate.ts';

/**
 * Choice puzzles ("If the robot meets a rock" / "If the tile is red"): ONE program runs on two or
 * three boards side by side, so counting fixed steps fails and the child must use an `if` block.
 */

export interface ChoiceBoard {
  readonly id: string;
  readonly canvas: Canvas;
  readonly start: RobotState;
  readonly rocks: readonly Point[];
  readonly redTiles: readonly Point[];
  readonly finish: Point;
}

export interface ChoicePuzzleSpec {
  readonly id: string;
  readonly order: number;
  readonly intro?: 'if-rock' | 'if-tile' | 'if-else' | 'repeat-until';
  readonly boards: readonly ChoiceBoard[];
  readonly toolbox: readonly ToolboxItem[];
  readonly blockLimit: number;
  readonly solution: ValidProgram;
}

export interface ChoicePuzzle extends ChoicePuzzleSpec {}

export function boardWorld(board: ChoiceBoard): World {
  return {
    canvas: board.canvas,
    start: board.start,
    rocks: board.rocks,
    redTiles: board.redTiles,
    finish: board.finish,
  };
}

export function defineChoicePuzzle(spec: ChoicePuzzleSpec): ChoicePuzzle {
  if (spec.boards.length < 2) throw new Error(`Choice puzzle "${spec.id}" needs at least two boards.`);
  const fit = checkFit(spec.solution, spec.toolbox, spec.blockLimit);
  if (fit.length > 0) throw new Error(`Choice puzzle "${spec.id}" solution does not fit: ${JSON.stringify(fit)}`);
  for (const board of spec.boards) {
    const run = runProgram(spec.solution, boardWorld(board));
    if (run.outcome !== 'finished') {
      throw new Error(`Choice puzzle "${spec.id}" board "${board.id}" hit the step limit.`);
    }
    if (run.bumps.length > 0) {
      throw new Error(`Choice puzzle "${spec.id}" board "${board.id}" bumped a rock or edge.`);
    }
    if (!samePoint(run.robot, board.finish)) {
      throw new Error(`Choice puzzle "${spec.id}" board "${board.id}" did not reach the flower.`);
    }
  }
  return spec;
}

interface BoardRunResult {
  readonly boardId: string;
  readonly run: RunResult;
  readonly reached: boolean;
  readonly bumped: boolean;
  readonly bumpedRock: boolean;
  readonly segments: readonly Segment[];
}

export interface ChoiceCheckResult {
  readonly solved: boolean;
  readonly boards: readonly BoardRunResult[];
}

/** Runs one program against every board in the puzzle and checks whether ALL boards reach their flower cleanly. */
export function runChoicePuzzle(puzzle: ChoicePuzzle, program: ValidProgram): ChoiceCheckResult {
  const boards = puzzle.boards.map((board): BoardRunResult => {
    const run = runProgram(program, boardWorld(board));
    const reached = run.outcome === 'finished' && run.bumps.length === 0 && samePoint(run.robot, board.finish);
    return {
      boardId: board.id,
      run,
      reached,
      bumped: run.bumps.length > 0,
      bumpedRock: run.bumps.some((bump) => bump.reason === 'rock'),
      segments: run.segments,
    };
  });
  return { solved: boards.every((each) => each.reached), boards };
}

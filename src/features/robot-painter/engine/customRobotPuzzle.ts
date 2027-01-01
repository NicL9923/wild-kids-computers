import { z } from 'zod';
import {
  emptyPuzzleBank,
  savedPuzzleBankSchema,
  type SavedPuzzleBank,
  type SolvabilityResult,
} from '../../../core/activityKit/deeper/makeForSomeone.ts';
import { canonicalDrawing } from './drawing.ts';
import type { Segment } from './geometry.ts';
import { runProgram, type World } from './interpreter.ts';
import { MOVE_DIRECTIONS, type BlockDraft, type MoveDirection } from './program.ts';
import { buildProgram } from './validate.ts';

/**
 * Pure model for "Make one for someone" in Robot drawing: the child builds a short sequence of
 * arrow moves on a 5x5 grid. The app runs it to confirm it draws at least two lines without
 * bumping into the edge, saves it on this device, and compares a solver's drawing by canonical
 * segments so any valid route that draws the same picture counts as solved.
 */

export const ROBOT_MAKE_WORLD: World = {
  canvas: { width: 5, height: 5 },
  start: { x: 2, y: 2, heading: 0, penDown: true, color: 'blue' },
};

const MIN_ROBOT_PUZZLE_STEPS = 2;
export const MAX_ROBOT_PUZZLE_STEPS = 10;

export interface CustomRobotPuzzle {
  readonly steps: readonly MoveDirection[];
}

export type RobotPuzzleInvalidReason = 'too-short' | 'hits-edge' | 'needs-lines';

/** Runs a sequence of arrow moves on the 5x5 maker canvas. */
export function runRobotSteps(steps: readonly MoveDirection[]): {
  readonly segments: readonly Segment[];
  readonly bumpedEdge: boolean;
} {
  const drafts: BlockDraft[] = steps.map((direction) => ({ kind: 'move', direction }));
  const program = buildProgram(drafts);
  const result = runProgram(program, ROBOT_MAKE_WORLD);
  return {
    segments: canonicalDrawing(result.segments),
    bumpedEdge: result.bumps.length > 0,
  };
}

/** Checks that a child's robot puzzle draws at least two distinct lines and stays on the paper. */
export function validateCustomRobotPuzzle(puzzle: CustomRobotPuzzle): SolvabilityResult<RobotPuzzleInvalidReason> {
  if (puzzle.steps.length < MIN_ROBOT_PUZZLE_STEPS) {
    return { ok: false, reason: 'too-short' };
  }
  const run = runRobotSteps(puzzle.steps);
  if (run.bumpedEdge) {
    return { ok: false, reason: 'hits-edge' };
  }
  if (run.segments.length < MIN_ROBOT_PUZZLE_STEPS) {
    return { ok: false, reason: 'needs-lines' };
  }
  return { ok: true };
}

/** True when `attempt` draws the exact same canonical picture as `target` without leaving the paper. */
export function robotAttemptMatches(target: CustomRobotPuzzle, attempt: readonly MoveDirection[]): boolean {
  const expected = runRobotSteps(target.steps);
  const actual = runRobotSteps(attempt);
  if (actual.bumpedEdge) return false;
  if (expected.segments.length !== actual.segments.length) return false;
  return expected.segments.every((seg, i) => {
    const other = actual.segments[i];
    return (
      other !== undefined &&
      seg.from.x === other.from.x &&
      seg.from.y === other.from.y &&
      seg.to.x === other.to.x &&
      seg.to.y === other.to.y &&
      seg.color === other.color
    );
  });
}

const customRobotPuzzleSchema: z.ZodType<CustomRobotPuzzle> = z
  .object({
    steps: z.array(z.enum(MOVE_DIRECTIONS)).min(MIN_ROBOT_PUZZLE_STEPS).max(MAX_ROBOT_PUZZLE_STEPS),
  })
  .refine((puzzle) => validateCustomRobotPuzzle(puzzle).ok, 'Robot puzzle must draw at least two lines on the paper.');

export type SavedRobotPuzzles = SavedPuzzleBank<CustomRobotPuzzle>;

export const savedRobotPuzzlesSchema: z.ZodType<SavedRobotPuzzles> = savedPuzzleBankSchema(customRobotPuzzleSchema);

export const emptySavedRobotPuzzles = (): SavedRobotPuzzles => emptyPuzzleBank<CustomRobotPuzzle>();

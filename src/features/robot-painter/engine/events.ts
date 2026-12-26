import { canonicalDrawing, compareDrawings } from './drawing.ts';
import type { Canvas, Point, Segment } from './geometry.ts';
import { runProgram, type RobotState } from './interpreter.ts';
import type { BlockDraft, PenColor } from './program.ts';
import { buildProgram, validateProgram } from './validate.ts';

/**
 * Event puzzles ("When this happens"): two triggers each hold a short list of blocks (1 to 3).
 * Nothing runs until the child fires a trigger (pressing/tapping the robot, the flower, or Space).
 */

export interface EventProgramDraft {
  readonly robot: readonly BlockDraft[];
  readonly second: readonly BlockDraft[];
}

export interface EventPuzzleSpec {
  readonly id: string;
  readonly order: number;
  readonly canvas: Canvas;
  readonly start: {
    readonly x: number;
    readonly y: number;
    readonly heading?: number;
    readonly color?: PenColor;
  };
  /** Max blocks allowed under each event trigger. */
  readonly slotLimit: number;
  /** Whether the child may place color blocks (for the color-change event puzzle). */
  readonly allowColor?: boolean;
  /** Reference trigger order that solves the puzzle. */
  readonly fireOrder: readonly ('robot' | 'second')[];
  /** One valid solution across both triggers. */
  readonly solution: EventProgramDraft;
  /** Starting blocks (e.g., round 1 pre-fills the robot trigger so the child sees an event run). */
  readonly starting: EventProgramDraft;
}

export interface EventPuzzle extends Omit<EventPuzzleSpec, 'start'> {
  readonly start: RobotState;
  readonly target: readonly Segment[];
  readonly finish: Point;
}

export function defineEventPuzzle(spec: EventPuzzleSpec): EventPuzzle {
  const start: RobotState = {
    x: spec.start.x,
    y: spec.start.y,
    heading: spec.start.heading ?? 0,
    penDown: true,
    color: spec.start.color ?? 'blue',
  };
  const sequence = spec.fireOrder.flatMap((key) => spec.solution[key]);
  const program = buildProgram(sequence);
  const run = runProgram(program, { canvas: spec.canvas, start });
  if (run.outcome !== 'finished') throw new Error(`Event puzzle "${spec.id}" hit the step limit.`);
  if (run.bumps.length > 0) throw new Error(`Event puzzle "${spec.id}" bumped an edge.`);
  const target = canonicalDrawing(run.segments);
  if (target.length === 0) throw new Error(`Event puzzle "${spec.id}" draws nothing.`);
  return {
    id: spec.id,
    order: spec.order,
    canvas: spec.canvas,
    start,
    slotLimit: spec.slotLimit,
    allowColor: spec.allowColor,
    fireOrder: spec.fireOrder,
    solution: spec.solution,
    starting: spec.starting,
    target,
    finish: { x: run.robot.x, y: run.robot.y },
  };
}

export interface EventRunState {
  readonly robot: RobotState;
  readonly segments: readonly Segment[];
  readonly fired: readonly ('robot' | 'second')[];
  readonly bumped: boolean;
}

export function initialEventRun(puzzle: EventPuzzle): EventRunState {
  return { robot: puzzle.start, segments: [], fired: [], bumped: false };
}

/** Runs one event trigger's blocks from the current robot state. Returns the updated state. */
export function fireEventTrigger(
  puzzle: EventPuzzle,
  state: EventRunState,
  trigger: 'robot' | 'second',
  program: EventProgramDraft,
): EventRunState {
  const blocks = program[trigger];
  if (blocks.length === 0) return state;
  const checked = validateProgram({
    blocks: blocks.map((block, index) => ({ ...block, id: `${trigger}-${String(index)}` })),
    definitions: [],
  });
  if (!checked.ok) return state;
  const run = runProgram(checked.program, { canvas: puzzle.canvas, start: state.robot });
  const fired = state.fired.includes(trigger) ? state.fired : [...state.fired, trigger];
  return {
    robot: run.robot,
    segments: [...state.segments, ...run.segments],
    fired,
    bumped: state.bumped || run.bumps.length > 0,
  };
}

/** Checks whether the drawn picture matches the puzzle target and both triggers actually ran. */
export function isEventSolved(puzzle: EventPuzzle, state: EventRunState): boolean {
  if (!state.fired.includes('robot') || !state.fired.includes('second')) return false;
  const diff = compareDrawings(state.segments, puzzle.target);
  return diff.missing.length === 0 && diff.extra.length === 0 && diff.wrongColor.length === 0;
}

/** Runs a full event program in `puzzle.fireOrder` for tests and validation. */
export function runEventProgram(puzzle: EventPuzzle, program: EventProgramDraft): EventRunState {
  let state = initialEventRun(puzzle);
  for (const trigger of puzzle.fireOrder) {
    state = fireEventTrigger(puzzle, state, trigger, program);
  }
  return state;
}

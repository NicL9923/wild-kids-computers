import { canonicalDrawing, compareDrawings } from './drawing.ts';
import type { Canvas, Point, Segment } from './geometry.ts';
import { runProgram, stepProgram, type RobotState, type World } from './interpreter.ts';
import type { BlockDraft, PenColor } from './program.ts';
import { checkFit, type ToolboxItem } from './toolbox.ts';
import { buildProgram, validateProgram, type ValidProgram } from './validate.ts';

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
    ...(spec.allowColor !== undefined ? { allowColor: spec.allowColor } : {}),
    fireOrder: spec.fireOrder,
    solution: spec.solution,
    starting: spec.starting,
    target,
    finish: { x: run.robot.x, y: run.robot.y },
  };
}

type ColorSource = 'start' | 'robot' | 'second';

export interface EventRunState {
  readonly robot: RobotState;
  readonly segments: readonly Segment[];
  readonly segmentSources: readonly ColorSource[];
  readonly colorSource: ColorSource;
  readonly fired: readonly ('robot' | 'second')[];
  readonly bumped: boolean;
}

export function initialEventRun(puzzle: EventPuzzle): EventRunState {
  return {
    robot: puzzle.start,
    segments: [],
    segmentSources: [],
    colorSource: 'start',
    fired: [],
    bumped: false,
  };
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
  const gen = stepProgram(checked.program, { canvas: puzzle.canvas, start: state.robot });
  let colorSource: ColorSource = state.colorSource;
  let prevColor: PenColor = state.robot.color;
  const newSources: ColorSource[] = [];
  let next = gen.next();
  while (next.done !== true) {
    const event = next.value.event;
    if (event.kind === 'color') {
      if (next.value.robot.color !== prevColor) {
        colorSource = trigger;
      }
      prevColor = next.value.robot.color;
    } else if (event.kind === 'moved' && event.segment !== null) {
      newSources.push(colorSource);
    }
    next = gen.next();
  }
  const run = next.value;
  const fired = state.fired.includes(trigger) ? state.fired : [...state.fired, trigger];
  return {
    robot: run.robot,
    segments: [...state.segments, ...run.segments],
    segmentSources: [...state.segmentSources, ...newSources],
    colorSource,
    fired,
    bumped: state.bumped || run.bumps.length > 0,
  };
}

/** True when a color-order puzzle still needs the second trigger to supply the color before drawing. */
export function satisfiesColorOrder(puzzle: EventPuzzle, state: EventRunState): boolean {
  if (puzzle.allowColor !== true) return true;
  if (state.fired[0] !== 'second') return false;
  const targetColors = new Set(puzzle.target.map((segment) => segment.color));
  if (targetColors.size === 0 || state.segments.length === 0) return false;
  // Every segment drawn in a color different from start must have gotten its color from `second`.
  for (let i = 0; i < state.segments.length; i++) {
    const seg = state.segments[i];
    if (seg === undefined) continue;
    if (seg.color !== puzzle.start.color && state.segmentSources[i] !== 'second') return false;
  }
  return true;
}

/** Checks whether the drawn picture matches the puzzle target and both triggers actually ran. */
export function isEventSolved(puzzle: EventPuzzle, state: EventRunState): boolean {
  if (!state.fired.includes('robot') || !state.fired.includes('second')) return false;
  if (!satisfiesColorOrder(puzzle, state)) return false;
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

/**
 * Older-band event puzzles ("Events and loops", ages 9 to 12): two triggers each hold a full
 * `ValidProgram` (repeats, turns, colors, `if`). Each trigger produces its own visible action.
 */
export interface EventLoopPrograms {
  readonly robot: ValidProgram;
  readonly second: ValidProgram;
}

export interface EventLoopPuzzleSpec {
  readonly id: string;
  readonly order: number;
  readonly canvas: Canvas;
  readonly start: {
    readonly x: number;
    readonly y: number;
    readonly heading?: number;
    readonly color?: PenColor;
  };
  readonly rocks?: readonly Point[];
  readonly redTiles?: readonly Point[];
  readonly toolbox: readonly ToolboxItem[];
  /** Max blocks per trigger. */
  readonly blockLimit: number;
  /** Reference trigger sequence that draws the target. */
  readonly fireOrder: readonly ('robot' | 'second')[];
  readonly solution: EventLoopPrograms;
  readonly starting: EventLoopPrograms;
}

export interface EventLoopPuzzle extends Omit<EventLoopPuzzleSpec, 'start'> {
  readonly start: RobotState;
  readonly target: readonly Segment[];
  readonly finish: Point;
}

export interface EventLoopRunState {
  readonly robot: RobotState;
  readonly segments: readonly Segment[];
  readonly fired: readonly ('robot' | 'second')[];
  readonly fires: number;
  readonly bumped: boolean;
  readonly bumpedRock: boolean;
  readonly hitStepLimit: boolean;
  readonly hitUntilLimit: boolean;
}

export function eventLoopWorld(puzzle: EventLoopPuzzle, robot: RobotState = puzzle.start): World {
  return {
    canvas: puzzle.canvas,
    start: robot,
    ...(puzzle.rocks !== undefined ? { rocks: puzzle.rocks } : {}),
    ...(puzzle.redTiles !== undefined ? { redTiles: puzzle.redTiles } : {}),
  };
}

export function initialEventLoopRun(puzzle: EventLoopPuzzle): EventLoopRunState {
  return {
    robot: puzzle.start,
    segments: [],
    fired: [],
    fires: 0,
    bumped: false,
    bumpedRock: false,
    hitStepLimit: false,
    hitUntilLimit: false,
  };
}

export function fireEventLoopTrigger(
  puzzle: EventLoopPuzzle,
  state: EventLoopRunState,
  trigger: 'robot' | 'second',
  programs: EventLoopPrograms,
): EventLoopRunState {
  const program = programs[trigger];
  if (program.blocks.length === 0) return state;
  const run = runProgram(program, eventLoopWorld(puzzle, state.robot));
  const fired = state.fired.includes(trigger) ? state.fired : [...state.fired, trigger];
  return {
    robot: run.robot,
    segments: [...state.segments, ...run.segments],
    fired,
    fires: state.fires + 1,
    bumped: state.bumped || run.bumps.length > 0,
    bumpedRock: state.bumpedRock || run.bumps.some((bump) => bump.reason === 'rock'),
    hitStepLimit: state.hitStepLimit || run.outcome === 'step-limit',
    hitUntilLimit: state.hitUntilLimit || run.hitUntilLimit === true,
  };
}

export function isEventLoopSolved(puzzle: EventLoopPuzzle, state: EventLoopRunState): boolean {
  if (state.bumped || state.hitStepLimit) return false;
  if (!state.fired.includes('robot') || !state.fired.includes('second')) return false;
  const diff = compareDrawings(state.segments, puzzle.target);
  return diff.missing.length === 0 && diff.extra.length === 0 && diff.wrongColor.length === 0;
}

/**
 * Whether some order of more presses still draws the picture. Presses may come in any order and
 * repeat, so counting them cannot tell a mistake from a long way round. Ink never comes off, so
 * a state with an extra line is a dead end, as is one where the robot has hit something.
 */
export function canStillSolveEventLoop(
  puzzle: EventLoopPuzzle,
  state: EventLoopRunState,
  programs: EventLoopPrograms,
): boolean {
  const seen = new Set<string>();
  let reached: readonly EventLoopRunState[] = [state];
  for (let presses = 0; presses <= puzzle.fireOrder.length; presses += 1) {
    const open: EventLoopRunState[] = [];
    for (const at of reached) {
      if (isEventLoopSolved(puzzle, at)) return true;
      const diff = compareDrawings(at.segments, puzzle.target);
      if (at.bumped || at.hitStepLimit || at.hitUntilLimit || diff.extra.length > 0) continue;
      const { x, y, heading, color, penDown } = at.robot;
      const place = [x.toFixed(6), y.toFixed(6), heading, color, penDown, at.fired.length];
      const key = JSON.stringify([place, diff.missing, diff.wrongColor]);
      if (seen.has(key)) continue;
      seen.add(key);
      open.push(at);
    }
    reached = open.flatMap((at) => [
      fireEventLoopTrigger(puzzle, at, 'robot', programs),
      fireEventLoopTrigger(puzzle, at, 'second', programs),
    ]);
  }
  return false;
}

export function runEventLoopProgram(puzzle: EventLoopPuzzle, programs: EventLoopPrograms): EventLoopRunState {
  let state = initialEventLoopRun(puzzle);
  for (const trigger of puzzle.fireOrder) {
    state = fireEventLoopTrigger(puzzle, state, trigger, programs);
  }
  return state;
}

export function defineEventLoopPuzzle(spec: EventLoopPuzzleSpec): EventLoopPuzzle {
  const start: RobotState = {
    x: spec.start.x,
    y: spec.start.y,
    heading: spec.start.heading ?? 0,
    penDown: true,
    color: spec.start.color ?? 'blue',
  };
  for (const [label, program] of [
    ['solution.robot', spec.solution.robot],
    ['solution.second', spec.solution.second],
    ['starting.robot', spec.starting.robot],
    ['starting.second', spec.starting.second],
  ] as const) {
    const issues = checkFit(program, spec.toolbox, spec.blockLimit);
    if (issues.length > 0) {
      throw new Error(`Event loop puzzle "${spec.id}" ${label} does not fit: ${JSON.stringify(issues)}`);
    }
  }
  const base: EventLoopPuzzle = {
    id: spec.id,
    order: spec.order,
    canvas: spec.canvas,
    start,
    ...(spec.rocks !== undefined ? { rocks: spec.rocks } : {}),
    ...(spec.redTiles !== undefined ? { redTiles: spec.redTiles } : {}),
    toolbox: spec.toolbox,
    blockLimit: spec.blockLimit,
    fireOrder: spec.fireOrder,
    solution: spec.solution,
    starting: spec.starting,
    target: [],
    finish: { x: start.x, y: start.y },
  };
  const run = runEventLoopProgram(base, spec.solution);
  if (run.hitStepLimit) throw new Error(`Event loop puzzle "${spec.id}" hit the step limit.`);
  if (run.bumped) throw new Error(`Event loop puzzle "${spec.id}" bumped a rock or edge.`);
  if (!run.fired.includes('robot') || !run.fired.includes('second')) {
    throw new Error(`Event loop puzzle "${spec.id}" must fire both triggers.`);
  }
  const target = canonicalDrawing(run.segments);
  if (target.length === 0) throw new Error(`Event loop puzzle "${spec.id}" draws nothing.`);
  return {
    ...base,
    target,
    finish: { x: run.robot.x, y: run.robot.y },
  };
}

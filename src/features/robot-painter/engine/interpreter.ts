import {
  DIRECTION_HEADINGS,
  insideCanvas,
  normalizeHeading,
  samePoint,
  unitStep,
  type Canvas,
  type Point,
  type Segment,
} from './geometry.ts';
import {
  MAX_DISTANCE,
  type Block,
  type Definition,
  type IfCondition,
  type LeafBlock,
  type PenColor,
  type UntilCondition,
} from './program.ts';
import type { ValidProgram } from './validate.ts';

/**
 * The robot. `heading` is whole degrees clockwise from up. The pen starts down, so the first
 * move draws, which is what a child expects from the youngest puzzles. `size` defaults to 1.
 */
export interface RobotState {
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly penDown: boolean;
  readonly color: PenColor;
  readonly size?: number;
}

/** Where a run starts. A puzzle supplies one, and free mode supplies one per band. */
export interface World {
  readonly canvas: Canvas;
  readonly start: RobotState;
  /** Cells holding a rock the robot cannot cross. */
  readonly rocks?: readonly Point[];
  /** Cells marked with a red tile for `if the tile is red`. */
  readonly redTiles?: readonly Point[];
  /** Optional flower location for `repeat until the flower`. */
  readonly finish?: Point;
}

/**
 * The most primitive steps one run may take. Recursion is not allowed, so every valid program
 * ends, but nested repeats can still be long. Reaching the cap is an ordinary outcome.
 */
export const MAX_STEPS = 5000;

/**
 * The most iterations one `repeat-until` block may take before stopping gently. Prevents an
 * unreachable condition from spinning indefinitely.
 */
export const MAX_UNTIL_ITERATIONS = 100;

/** What one primitive step did. */
type StepEvent =
  /** The robot moved. `segment` is the line it drew, or null with the pen up. */
  | { readonly kind: 'moved'; readonly segment: Segment | null }
  /** The move would leave the canvas or hit a rock. The robot turned to face it and stayed put. */
  | { readonly kind: 'bumped'; readonly blocked: Point; readonly reason: 'edge' | 'rock' }
  | { readonly kind: 'turned' }
  | { readonly kind: 'pen-up' }
  | { readonly kind: 'pen-down' }
  | { readonly kind: 'color' }
  | { readonly kind: 'size' }
  | { readonly kind: 'checked'; readonly condition: IfCondition; readonly passed: boolean }
  | { readonly kind: 'checked-until'; readonly condition: UntilCondition; readonly done: boolean };

export interface RunStep {
  /** 0 for the first primitive step. */
  readonly index: number;
  /** The primitive block that ran. */
  readonly blockId: string;
  /**
   * The repeat, call, and define blocks around it, outermost first. A screen highlights these
   * too, so the child sees which repeat or which defined block is running.
   */
  readonly within: readonly string[];
  readonly event: StepEvent;
  readonly robot: RobotState;
  /** Every line drawn so far, in drawing order. A fresh array for each step. */
  readonly drawing: readonly Segment[];
}

interface Bump {
  readonly blockId: string;
  /** Where the robot stood. */
  readonly at: Point;
  /** Where the move would have gone. */
  readonly blocked: Point;
  /** Whether the robot met a rock or the edge of the canvas. */
  readonly reason: 'edge' | 'rock';
}

export interface RunResult {
  /** `step-limit` means the run stopped after MAX_STEPS steps or a repeat-until cap with blocks still to run. */
  readonly outcome: 'finished' | 'step-limit';
  /** True when a `repeat-until` loop stopped because it reached MAX_UNTIL_ITERATIONS without meeting its stop condition. */
  readonly hitUntilLimit?: boolean;
  readonly robot: RobotState;
  /** Every line drawn, in drawing order. canonicalDrawing turns this into the picture. */
  readonly segments: readonly Segment[];
  readonly bumps: readonly Bump[];
  readonly steps: number;
  /** Moves made with the pen up, which drew nothing. */
  readonly penUpMoves: number;
  /** Calls executed against a defined block with nothing inside it. */
  readonly emptyCalls: number;
}

/** The path above the program's own blocks. One array, so both entry points start the same. */
const TOP: readonly string[] = [];

interface StepRecord {
  readonly blockId: string;
  readonly within: readonly string[];
  readonly event: StepEvent;
}

function hasCell(cells: readonly Point[] | undefined, target: Point): boolean {
  if (cells === undefined) return false;
  return cells.some((cell) => Math.abs(cell.x - target.x) < 1e-6 && Math.abs(cell.y - target.y) < 1e-6);
}

/** One run in progress. Only this module changes it. */
class Machine {
  robot: RobotState;
  readonly segments: Segment[] = [];
  readonly bumps: Bump[] = [];
  steps = 0;
  penUpMoves = 0;
  emptyCalls = 0;
  halted = false;
  hitUntilLimit = false;
  private readonly definitions: readonly Definition[];
  private readonly known = new Map<Block, boolean>();
  private readonly emptyKnown = new Map<Block, boolean>();
  private readonly canvas: Canvas;
  private readonly rocks: readonly Point[] | undefined;
  private readonly redTiles: readonly Point[] | undefined;
  private readonly finish: Point | undefined;
  private readonly limit: number;
  private readonly untilLimit: number;

  constructor(program: ValidProgram, world: World, limit: number, untilLimit = MAX_UNTIL_ITERATIONS) {
    this.robot = world.start;
    this.canvas = world.canvas;
    this.rocks = world.rocks;
    this.redTiles = world.redTiles;
    this.finish = world.finish;
    this.limit = limit;
    this.untilLimit = untilLimit;
    this.definitions = program.definitions;
  }

  /**
   * Whether running a block takes at least one primitive step. A repeat or a call that takes
   * none is skipped, so every loop pass and every call reaches a step, and the step cap bounds
   * all the work. An `if` block always counts its condition check as a step, so nested repeats
   * around a false `if` can never spin past the cap.
   */
  private takesSteps(block: Block): boolean {
    if (block.kind !== 'repeat' && block.kind !== 'call') return true;
    let known = this.known.get(block);
    if (known === undefined) {
      known =
        block.kind === 'repeat'
          ? block.count > 0 && block.body.some((inner) => this.takesSteps(inner))
          : this.definitions.some(
              (definition) => definition.name === block.name && definition.body.some((inner) => this.takesSteps(inner)),
            );
      this.known.set(block, known);
    }
    return known;
  }

  /** Whether running a block reaches a call to a defined block whose body is empty. */
  private callsEmpty(block: Block): boolean {
    if (
      block.kind !== 'call' &&
      block.kind !== 'repeat' &&
      block.kind !== 'repeat-until' &&
      block.kind !== 'if' &&
      block.kind !== 'if-else'
    ) {
      return false;
    }
    let known = this.emptyKnown.get(block);
    if (known === undefined) {
      if (block.kind === 'repeat') {
        known = block.count > 0 && block.body.some((inner) => this.callsEmpty(inner));
      } else if (block.kind === 'if' || block.kind === 'repeat-until') {
        known = block.body.some((inner) => this.callsEmpty(inner));
      } else if (block.kind === 'if-else') {
        known =
          block.body.some((inner) => this.callsEmpty(inner)) || block.elseBody.some((inner) => this.callsEmpty(inner));
      } else {
        const definition = this.definitions.find((each) => each.name === block.name);
        known =
          definition !== undefined &&
          (definition.body.length === 0 || definition.body.some((inner) => this.callsEmpty(inner)));
      }
      this.emptyKnown.set(block, known);
    }
    return known;
  }

  private checkCondition(condition: IfCondition): boolean {
    switch (condition) {
      case 'rock-ahead': {
        const step = unitStep(this.robot.heading);
        const ahead = { x: Math.round(this.robot.x + step.x), y: Math.round(this.robot.y + step.y) };
        return hasCell(this.rocks, ahead);
      }
      case 'tile-red':
        return hasCell(this.redTiles, { x: Math.round(this.robot.x), y: Math.round(this.robot.y) });
      case 'edge-ahead': {
        const step = unitStep(this.robot.heading);
        return !insideCanvas({ x: this.robot.x + step.x, y: this.robot.y + step.y }, this.canvas);
      }
    }
  }

  private checkUntil(condition: UntilCondition): boolean {
    switch (condition) {
      case 'at-flower':
        return this.finish !== undefined && samePoint(this.robot, this.finish);
      case 'edge-ahead': {
        const step = unitStep(this.robot.heading);
        return !insideCanvas({ x: this.robot.x + step.x, y: this.robot.y + step.y }, this.canvas);
      }
      case 'rock-ahead': {
        const step = unitStep(this.robot.heading);
        const ahead = { x: Math.round(this.robot.x + step.x), y: Math.round(this.robot.y + step.y) };
        return hasCell(this.rocks, ahead);
      }
    }
  }

  *run(blocks: readonly Block[], within: readonly string[]): Generator<StepRecord, void> {
    for (const block of blocks) {
      if (this.halted) return;
      if (!this.takesSteps(block)) {
        if (this.callsEmpty(block)) this.emptyCalls++;
        continue;
      }
      if (block.kind === 'repeat') {
        const inner = [...within, block.id];
        for (let pass = 0; pass < block.count && !this.halted; pass++) yield* this.run(block.body, inner);
      } else if (block.kind === 'repeat-until') {
        const inner = [...within, block.id];
        let passes = 0;
        while (!this.halted) {
          if (this.steps >= this.limit) {
            this.halted = true;
            return;
          }
          if (passes >= this.untilLimit) {
            this.halted = true;
            this.hitUntilLimit = true;
            return;
          }
          this.steps++;
          const done = this.checkUntil(block.condition);
          yield { blockId: block.id, within, event: { kind: 'checked-until', condition: block.condition, done } };
          if (done || this.halted) break;
          passes++;
          yield* this.run(block.body, inner);
        }
      } else if (block.kind === 'if') {
        if (this.steps >= this.limit) {
          this.halted = true;
          return;
        }
        this.steps++;
        const passed = this.checkCondition(block.condition);
        yield { blockId: block.id, within, event: { kind: 'checked', condition: block.condition, passed } };
        if (passed && !this.halted) yield* this.run(block.body, [...within, block.id]);
      } else if (block.kind === 'if-else') {
        if (this.steps >= this.limit) {
          this.halted = true;
          return;
        }
        this.steps++;
        const passed = this.checkCondition(block.condition);
        yield { blockId: block.id, within, event: { kind: 'checked', condition: block.condition, passed } };
        if (!this.halted) {
          yield* this.run(passed ? block.body : block.elseBody, [...within, block.id]);
        }
      } else if (block.kind === 'call') {
        // Names are unique in a ValidProgram, and every call has a definition, so one body runs.
        for (const definition of this.definitions) {
          if (definition.name === block.name) yield* this.run(definition.body, [...within, block.id, definition.id]);
        }
      } else {
        if (this.steps >= this.limit) {
          this.halted = true;
          return;
        }
        this.steps++;
        yield { blockId: block.id, within, event: this.apply(block) };
      }
    }
  }

  private apply(block: Exclude<LeafBlock, { kind: 'call' }>): StepEvent {
    const robot = this.robot;
    switch (block.kind) {
      case 'move':
        return this.move({ ...robot, heading: DIRECTION_HEADINGS[block.direction] }, 1, block.id);
      case 'forward':
        return this.move(robot, block.distance, block.id);
      case 'forward-size':
        return this.move(robot, robot.size ?? 1, block.id);
      case 'set-size':
        this.robot = { ...robot, size: block.value };
        return { kind: 'size' };
      case 'change-size': {
        const nextSize = Math.min(MAX_DISTANCE, Math.max(1, (robot.size ?? 1) + block.delta));
        this.robot = { ...robot, size: nextSize };
        return { kind: 'size' };
      }
      case 'turn': {
        const turn = block.direction === 'right' ? block.angle : -block.angle;
        this.robot = { ...robot, heading: normalizeHeading(robot.heading + turn) };
        return { kind: 'turned' };
      }
      case 'pen-up':
        this.robot = { ...robot, penDown: false };
        return { kind: 'pen-up' };
      case 'pen-down':
        this.robot = { ...robot, penDown: true };
        return { kind: 'pen-down' };
      case 'color':
        this.robot = { ...robot, color: block.color };
        return { kind: 'color' };
    }
  }

  private move(facing: RobotState, distance: number, blockId: string): StepEvent {
    const step = unitStep(facing.heading);
    const from = { x: facing.x, y: facing.y };
    const to = { x: facing.x + step.x * distance, y: facing.y + step.y * distance };
    const hitsRock = this.rocks !== undefined && this.rocks.length > 0 && this.stepsHitsRock(from, step, distance);
    if (!insideCanvas(to, this.canvas) || hitsRock) {
      const reason = hitsRock ? 'rock' : 'edge';
      const blocked = hitsRock || to;
      this.robot = facing;
      this.bumps.push({ blockId, at: from, blocked, reason });
      return { kind: 'bumped', blocked, reason };
    }
    this.robot = { ...facing, ...to };
    if (!facing.penDown) {
      this.penUpMoves++;
      return { kind: 'moved', segment: null };
    }
    const segment: Segment = { from, to, color: facing.color };
    this.segments.push(segment);
    return { kind: 'moved', segment };
  }

  /** Returns the first rock cell along the straight move, or false when the path is clear. */
  private stepsHitsRock(from: Point, step: Point, distance: number): Point | false {
    for (let d = 1; d <= distance; d++) {
      const cell = { x: Math.round(from.x + step.x * d), y: Math.round(from.y + step.y * d) };
      if (hasCell(this.rocks, cell)) return cell;
    }
    return false;
  }

  result(): RunResult {
    return {
      outcome: this.halted ? 'step-limit' : 'finished',
      ...(this.hitUntilLimit ? { hitUntilLimit: true } : {}),
      robot: this.robot,
      segments: [...this.segments],
      bumps: [...this.bumps],
      steps: this.steps,
      penUpMoves: this.penUpMoves,
      emptyCalls: this.emptyCalls,
    };
  }
}

/**
 * Runs a program one primitive step at a time. Each yielded step carries the robot and the
 * drawing after that step, and the generator returns the whole result when it ends.
 *
 *     const steps = stepProgram(program, world);
 *     for (let next = steps.next(); ; next = steps.next()) {
 *       if (next.done) { show(next.value); break; }
 *       animate(next.value);
 *     }
 */
export function* stepProgram(program: ValidProgram, world: World, limit = MAX_STEPS): Generator<RunStep, RunResult> {
  const machine = new Machine(program, world, limit);
  for (const record of machine.run(program.blocks, TOP)) {
    yield { ...record, index: machine.steps - 1, robot: machine.robot, drawing: [...machine.segments] };
  }
  return machine.result();
}

/** Runs a program to the end, or to the step cap, without building a picture for each step. */
export function runProgram(program: ValidProgram, world: World, limit = MAX_STEPS): RunResult {
  const machine = new Machine(program, world, limit);
  for (const _ of machine.run(program.blocks, TOP)) {
    // Each pass applies one step. Only the end matters here.
  }
  return machine.result();
}

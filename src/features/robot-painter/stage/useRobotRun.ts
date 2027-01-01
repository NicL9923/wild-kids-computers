import { useCallback, useEffect, useRef, useState } from 'react';
import type { ActivityKit } from '../../../activityShell/kit.ts';
import type { Band } from '../../../core/bands.ts';
import type { Segment } from '../engine/geometry.ts';
import {
  runProgram,
  stepProgram,
  type RobotState,
  type RunResult,
  type RunStep,
  type World,
} from '../engine/interpreter.ts';
import type { ValidProgram } from '../engine/validate.ts';
import { stepPause, stepsPerTick } from '../timing.ts';
import type { StageBump } from './RobotStage.tsx';

/**
 * Runs a program on the stage through the kit scope, so leaving the activity stops the robot. A
 * short run shows each step; a long one shows several at a time. The view says where the robot is, what it drew, and which block is running.
 */

export interface RunView {
  readonly robot: RobotState;
  readonly drawing: readonly Segment[];
  /** The block running now, and the repeat, call, and define blocks around it. */
  readonly active: { readonly blockId: string; readonly within: readonly string[] } | null;
  readonly bump: StageBump | null;
}

/** The share of a step's pause the stage spends gliding, so it rests a moment at each place. */
const GLIDE_SHARE = 0.85;

/**
 * - `idle`: the robot stands at the start, ready.
 * - `running`: stepping on its own.
 * - `paused`: part way, moved by "one step" or stopped by the child.
 * - `ended`: the run reached its end; the robot stays where it stopped.
 */
type RunStatus = 'idle' | 'running' | 'paused' | 'ended';

export interface RobotRun {
  readonly view: RunView;
  readonly status: RunStatus;
  /** How long the stage glides to each new place, or 0 when a tick covers several steps. */
  readonly glide: number;
  /** Runs the program to the end, or on from where "one step" left it. */
  run(program: ValidProgram, onEnd: (result: RunResult) => void): void;
  /** Runs a program starting from the current robot pose and preserving existing segments (for free-mode events). */
  runFrom(
    program: ValidProgram,
    fromRobot: RobotState,
    existingDrawing: readonly Segment[],
    onEnd: (result: RunResult) => void,
  ): void;
  /** Runs one step. Calls onEnd instead when the program has no step left. */
  stepOnce(program: ValidProgram, onEnd: (result: RunResult) => void): void;
  /** Stops where the robot is and keeps its drawing. Running again goes on from there. */
  halt(): void;
  /** Shows a whole program's result at once, gliding only its last step. For arrows that run at once. */
  show(program: ValidProgram): RunResult;
  /** Stops and puts the robot back at the start with clean paper. */
  reset(): void;
}

function startView(world: World): RunView {
  return { robot: world.start, drawing: [], active: null, bump: null };
}

/** The view after a whole program, with nothing running and no sound, such as a restored one. */
function finishedView(world: World, program: ValidProgram): RunView {
  const { robot, segments } = runProgram(program, world);
  return { ...startView(world), robot, drawing: segments };
}

/** A run that looks one step ahead, so it knows it has ended as its last step shows. */
function lookAhead(run: Generator<RunStep, RunResult>) {
  let next = run.next();
  return {
    /** The next step, or null when the run has ended. */
    take(): RunStep | null {
      if (next.done === true) return null;
      const step = next.value;
      next = run.next();
      return step;
    },
    result: (): RunResult | null => (next.done === true ? next.value : null),
  };
}

export function useRobotRun(
  kit: Pick<ActivityKit<unknown>, 'scope' | 'play'>,
  world: World,
  band: Band,
  /** A saved program whose result shows at once on the first view. */
  restored: ValidProgram | null = null,
): RobotRun {
  const [view, setView] = useState<RunView>(() =>
    restored === null ? startView(world) : finishedView(world, restored),
  );
  const [status, setStatus] = useState<RunStatus>('idle');
  const [glide, setGlide] = useState(() => stepPause(1, band) * GLIDE_SHARE);
  const steps = useRef<ReturnType<typeof lookAhead> | null>(null);
  /** Whether `steps.current` belongs to a `runFrom` trigger run rather than the main program. */
  const fromRun = useRef(false);
  const cancel = useRef<(() => void) | null>(null);
  const bumps = useRef(0);
  const { scope, play } = kit;

  const stop = useCallback(() => {
    cancel.current?.();
    cancel.current = null;
  }, []);

  /** The view after `step`, with the newest bump of the steps it stands for. */
  const toView = useCallback(
    (step: RunStep, bumped: RunStep | null = step.event.kind === 'bumped' ? step : null): RunView => {
      let bump: StageBump | null = null;
      if (bumped?.event.kind === 'bumped') {
        bumps.current += 1;
        bump = { key: bumps.current, at: { x: bumped.robot.x, y: bumped.robot.y }, blocked: bumped.event.blocked };
        play('nudge');
      }
      return { robot: step.robot, drawing: step.drawing, active: { blockId: step.blockId, within: step.within }, bump };
    },
    [play],
  );

  /** The run in progress, or a new one. */
  const begin = useCallback(
    (program: ValidProgram): ReturnType<typeof lookAhead> => {
      if (fromRun.current) {
        fromRun.current = false;
        steps.current = null;
      }
      steps.current ??= lookAhead(stepProgram(program, world));
      return steps.current;
    },
    [world],
  );

  const finish = useCallback((result: RunResult, onEnd: (result: RunResult) => void) => {
    fromRun.current = false;
    steps.current = null;
    cancel.current = null;
    setStatus('ended');
    setView((current) => ({ ...current, active: null }));
    onEnd(result);
  }, []);

  const run = useCallback(
    (program: ValidProgram, onEnd: (result: RunResult) => void) => {
      stop();
      const walker = begin(program);
      const total = runProgram(program, world).steps;
      const wait = stepPause(total, band);
      const batch = stepsPerTick(total, band);
      setGlide(batch === 1 ? wait * GLIDE_SHARE : 0);
      setStatus('running');
      const tick = () => {
        let last: RunStep | null = null;
        let bumped: RunStep | null = null;
        for (let taken = 0; taken < batch; taken++) {
          const step = walker.take();
          if (step === null) break;
          last = step;
          if (step.event.kind === 'bumped') bumped = step;
        }
        if (last === null) {
          const result = walker.result();
          if (result !== null) finish(result, onEnd);
          return;
        }
        setView(toView(last, bumped));
        cancel.current = scope.setTimeout(tick, wait);
      };
      tick();
    },
    [band, begin, finish, scope, stop, toView, world],
  );

  const stepOnce = useCallback(
    (program: ValidProgram, onEnd: (result: RunResult) => void) => {
      stop();
      const walker = begin(program);
      const step = walker.take();
      if (step !== null) {
        setGlide(stepPause(1, band) * GLIDE_SHARE);
        setStatus('paused');
        setView(toView(step));
      }
      const result = walker.result();
      if (result !== null) finish(result, onEnd);
    },
    [band, begin, finish, stop, toView],
  );

  const halt = useCallback(() => {
    stop();
    if (fromRun.current) {
      fromRun.current = false;
      steps.current = null;
      setStatus('ended');
      setView((current) => ({ ...current, active: null }));
      return;
    }
    setStatus((current) => (current === 'running' ? 'paused' : current));
  }, [stop]);

  const show = useCallback(
    (program: ValidProgram): RunResult => {
      stop();
      fromRun.current = false;
      steps.current = null;
      const generator = stepProgram(program, world);
      let last: RunStep | null = null;
      let next = generator.next();
      for (; next.done !== true; next = generator.next()) last = next.value;
      setGlide(stepPause(1, band) * GLIDE_SHARE);
      setStatus('idle');
      setView(last === null ? startView(world) : { ...toView(last), active: null });
      return next.value;
    },
    [band, stop, toView, world],
  );

  const reset = useCallback(() => {
    stop();
    fromRun.current = false;
    steps.current = null;
    setStatus('idle');
    setView(startView(world));
  }, [stop, world]);

  const runFrom = useCallback(
    (
      program: ValidProgram,
      fromRobot: RobotState,
      existingDrawing: readonly Segment[],
      onEnd: (result: RunResult) => void,
    ) => {
      stop();
      const eventWorld: World = { ...world, start: fromRobot };
      const walker = lookAhead(stepProgram(program, eventWorld));
      fromRun.current = true;
      steps.current = walker;
      const total = runProgram(program, eventWorld).steps;
      const wait = stepPause(total, band);
      const batch = stepsPerTick(total, band);
      setGlide(batch === 1 ? wait * GLIDE_SHARE : 0);
      setStatus('running');
      const tick = () => {
        let last: RunStep | null = null;
        let bumped: RunStep | null = null;
        for (let taken = 0; taken < batch; taken++) {
          const step = walker.take();
          if (step === null) break;
          last = step;
          if (step.event.kind === 'bumped') bumped = step;
        }
        if (last === null) {
          const result = walker.result();
          if (result !== null) finish(result, onEnd);
          return;
        }
        const merged = toView(last, bumped);
        setView({ ...merged, drawing: [...existingDrawing, ...merged.drawing] });
        cancel.current = scope.setTimeout(tick, wait);
      };
      tick();
    },
    [band, finish, scope, stop, toView, world],
  );

  // Leaving stops the robot. The scope would cancel the timer too; this keeps the ref honest.
  useEffect(() => stop, [stop]);

  return { view, status, glide, run, runFrom, stepOnce, halt, show, reset };
}

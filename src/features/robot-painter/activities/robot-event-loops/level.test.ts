import { describe, expect, it } from 'vitest';
import {
  fireEventLoopTrigger,
  initialEventLoopRun,
  isEventLoopSolved,
  runEventLoopProgram,
} from '../../engine/events.ts';
import { checkFit } from '../../engine/toolbox.ts';
import { buildProgram } from '../../engine/validate.ts';
import { generateLevel, steps } from './level.ts';

describe('robot-event-loops levels', () => {
  it('orders every step 1..N with no gaps or ties', () => {
    expect(steps.map((step) => step.order)).toEqual(steps.map((_, i) => i + 1));
  });

  it('proves every puzzle solvable by its reference programs and unsolved when empty', () => {
    const empty = { robot: buildProgram([]), second: buildProgram([]) };
    for (const [index, step] of steps.entries()) {
      expect(generateLevel(0, index)).toBe(step);
      expect(checkFit(step.solution.robot, step.toolbox, step.blockLimit)).toEqual([]);
      expect(checkFit(step.solution.second, step.toolbox, step.blockLimit)).toEqual([]);
      expect(isEventLoopSolved(step, runEventLoopProgram(step, step.solution))).toBe(true);
      expect(isEventLoopSolved(step, runEventLoopProgram(step, empty))).toBe(false);
    }
  });

  it('solves independent-trigger puzzles (steps 1 and 2) in either firing order', () => {
    for (const step of steps.slice(0, 2)) {
      let state = initialEventLoopRun(step);
      state = fireEventLoopTrigger(step, state, 'second', step.solution);
      expect(state.segments.length).toBeGreaterThan(0);
      expect(isEventLoopSolved(step, state)).toBe(false);
      state = fireEventLoopTrigger(step, state, 'robot', step.solution);
      expect(isEventLoopSolved(step, state)).toBe(true);
    }
  });

  it('rejects out-of-range step indices', () => {
    expect(() => generateLevel(0, -1)).toThrow(RangeError);
    expect(() => generateLevel(0, steps.length)).toThrow(RangeError);
  });
});

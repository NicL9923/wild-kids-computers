import { describe, expect, it } from 'vitest';
import { steps } from '../activities/robot-events/level.ts';
import { fireEventTrigger, initialEventRun, isEventSolved, runEventProgram } from './events.ts';
import { draft as d } from './program.ts';

describe('robot event puzzles', () => {
  it('orders puzzles from 1 with no gaps and unique ids', () => {
    expect(steps.map((step) => step.order)).toEqual(steps.map((_, i) => i + 1));
    expect(new Set(steps.map((step) => step.id)).size).toBe(steps.length);
  });

  it.each(steps.map((puzzle) => [puzzle.id, puzzle] as const))(
    '%s is solved by its reference solution and needs both triggers',
    (_id, puzzle) => {
      const solvedRun = runEventProgram(puzzle, puzzle.solution);
      expect(isEventSolved(puzzle, solvedRun)).toBe(true);

      const withoutRobot = runEventProgram(puzzle, { robot: [], second: puzzle.solution.second });
      expect(isEventSolved(puzzle, withoutRobot)).toBe(false);

      const withoutSecond = runEventProgram(puzzle, { robot: puzzle.solution.robot, second: [] });
      expect(isEventSolved(puzzle, withoutSecond)).toBe(false);
    },
  );

  it.each(steps.map((puzzle) => [puzzle.id, puzzle] as const))('%s does not start already solved', (_id, puzzle) => {
    expect(isEventSolved(puzzle, runEventProgram(puzzle, puzzle.starting))).toBe(false);
  });

  it('requires triggering color change before moving on spaceColor', () => {
    const spaceColor = steps.find((puzzle) => puzzle.id === 'spaceColor');
    if (spaceColor === undefined) throw new Error('Missing spaceColor');
    const wrongOrder = runEventProgram({ ...spaceColor, fireOrder: ['robot', 'second'] }, spaceColor.solution);
    expect(isEventSolved(spaceColor, wrongOrder)).toBe(false);
  });

  it('rejects spaceColor when robot sets the target color and second only changes color afterward', () => {
    const spaceColor = steps.find((puzzle) => puzzle.id === 'spaceColor');
    if (spaceColor === undefined) throw new Error('Missing spaceColor');
    const program = {
      robot: [d.color('red'), d.right(), d.right()],
      second: [d.color('green')],
    };
    let state = initialEventRun(spaceColor);
    state = fireEventTrigger(spaceColor, state, 'robot', program);
    state = fireEventTrigger(spaceColor, state, 'second', program);
    expect(isEventSolved(spaceColor, state)).toBe(false);
  });

  it('rejects spaceColor when second runs first with a different color while robot sets the target color', () => {
    const spaceColor = steps.find((puzzle) => puzzle.id === 'spaceColor');
    if (spaceColor === undefined) throw new Error('Missing spaceColor');
    const program = {
      robot: [d.color('red'), d.right(), d.right()],
      second: [d.color('green')],
    };
    let state = initialEventRun(spaceColor);
    state = fireEventTrigger(spaceColor, state, 'second', program);
    state = fireEventTrigger(spaceColor, state, 'robot', program);
    expect(isEventSolved(spaceColor, state)).toBe(false);
  });

  it('accepts spaceColor when second sets red first and robot has a redundant red before moving', () => {
    const spaceColor = steps.find((puzzle) => puzzle.id === 'spaceColor');
    if (spaceColor === undefined) throw new Error('Missing spaceColor');
    const program = {
      robot: [d.color('red'), d.right(), d.right()],
      second: [d.color('red')],
    };
    let state = initialEventRun(spaceColor);
    state = fireEventTrigger(spaceColor, state, 'second', program);
    state = fireEventTrigger(spaceColor, state, 'robot', program);
    expect(isEventSolved(spaceColor, state)).toBe(true);

    // Firing robot first still fails the color-order rule.
    let reversed = initialEventRun(spaceColor);
    reversed = fireEventTrigger(spaceColor, reversed, 'robot', program);
    reversed = fireEventTrigger(spaceColor, reversed, 'second', program);
    expect(isEventSolved(spaceColor, reversed)).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { steps } from '../activities/robot-events/level.ts';
import { isEventSolved, runEventProgram } from './events.ts';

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
});

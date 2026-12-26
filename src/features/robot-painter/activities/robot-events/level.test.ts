import { describe, expect, it } from 'vitest';
import { isEventSolved, runEventProgram } from '../../engine/events.ts';
import { generateLevel, steps } from './level.ts';

describe('robot-events levels', () => {
  it('returns the puzzle at each step and rejects out-of-range steps', () => {
    steps.forEach((step, index) => {
      const puzzle = generateLevel(0, index);
      expect(puzzle.id).toBe(step.id);
      expect(isEventSolved(puzzle, runEventProgram(puzzle, puzzle.solution))).toBe(true);
    });
    expect(() => generateLevel(0, -1)).toThrow(RangeError);
    expect(() => generateLevel(0, steps.length)).toThrow(RangeError);
  });
});

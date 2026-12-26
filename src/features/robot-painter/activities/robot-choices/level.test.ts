import { describe, expect, it } from 'vitest';
import { runChoicePuzzle } from '../../engine/choices.ts';
import { generateLevel, steps } from './level.ts';

describe('robot-choices levels', () => {
  it('returns the puzzle at each step and rejects out-of-range steps', () => {
    steps.forEach((step, index) => {
      const puzzle = generateLevel(0, index);
      expect(puzzle.id).toBe(step.id);
      expect(runChoicePuzzle(puzzle, puzzle.solution).solved).toBe(true);
    });
    expect(() => generateLevel(0, -1)).toThrow(RangeError);
    expect(() => generateLevel(0, steps.length)).toThrow(RangeError);
  });
});

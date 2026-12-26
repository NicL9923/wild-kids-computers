import { describe, expect, it } from 'vitest';
import { checkRun, runPuzzle } from '../../engine/puzzle.ts';
import { generateLevel } from './level.ts';

describe('robot-new-pictures levels', () => {
  it('generates solvable rounds for both bands from a fixed seed', () => {
    for (const band of ['band-3-5', 'band-6-8'] as const) {
      const level = generateLevel(123, 5, band);
      expect(checkRun(level, runPuzzle(level, level.solution))).toEqual({ solved: true });
      expect(generateLevel(123, 5, band).target).toEqual(level.target);
    }
  });
});

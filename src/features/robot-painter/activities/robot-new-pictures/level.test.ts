import { describe, expect, it } from 'vitest';
import { checkRun, runPuzzle } from '../../engine/puzzle.ts';
import { generateLevel } from './level.ts';

describe('robot-new-pictures levels', () => {
  it('generates solvable, deterministic rounds for all three bands including past levels', () => {
    const samples = [
      ['band-3-5', 1],
      ['band-3-5', 5],
      ['band-6-8', 1],
      ['band-6-8', 6],
      ['band-9-12', 1],
      ['band-9-12', 8],
      ['band-9-12', 10],
    ] as const;
    for (const [band, difficulty] of samples) {
      const level = generateLevel(123, difficulty, band);
      expect(checkRun(level, runPuzzle(level, level.solution))).toEqual({ solved: true });
      expect(generateLevel(123, difficulty, band).target).toEqual(level.target);
    }
  });
});

import type { Band } from '../../../../core/bands.ts';
import type { Puzzle } from '../../engine/puzzle.ts';
import { generateRandomRobotPuzzle } from '../../engine/randomPuzzle.ts';

/** Generates a fresh solvable robot puzzle for every seed, difficulty, and band. */
export function generateLevel(seed: number, difficulty: number, band: Band): Puzzle {
  return generateRandomRobotPuzzle(seed, difficulty, band);
}

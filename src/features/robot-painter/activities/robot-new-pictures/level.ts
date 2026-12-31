import type { Band, LookBand } from '../../../../core/bands.ts';
import type { Puzzle } from '../../engine/puzzle.ts';
import { generateRandomRobotPuzzle } from '../../engine/randomPuzzle.ts';

/** Generates a fresh solvable robot puzzle for every seed, difficulty, and content band. */
export function generateLevel(seed: number, difficulty: number, contentBand: Band, _lookBand?: LookBand): Puzzle {
  return generateRandomRobotPuzzle(seed, difficulty, contentBand);
}

import type { ChoicePuzzle } from '../../engine/choices.ts';
import firstRedTile from './puzzles/firstRedTile.ts';
import firstRockStep from './puzzles/firstRockStep.ts';
import redOrRockArrows from './puzzles/redOrRockArrows.ts';
import repeatAroundRock from './puzzles/repeatAroundRock.ts';
import rockStepDown from './puzzles/rockStepDown.ts';

/** Arrow-based `if` puzzles for ages 6 to 8, easiest first. */
export const steps: readonly ChoicePuzzle[] = [
  firstRockStep,
  rockStepDown,
  firstRedTile,
  repeatAroundRock,
  redOrRockArrows,
];

export function generateLevel(_seed: number, stepIndex: number): ChoicePuzzle {
  const puzzle = Number.isInteger(stepIndex) ? steps[stepIndex] : undefined;
  if (puzzle === undefined) {
    throw new RangeError(`No first-if puzzle at step ${String(stepIndex)}; there are ${String(steps.length)}.`);
  }
  return puzzle;
}

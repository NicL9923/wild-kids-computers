import type { ChoicePuzzle } from '../../engine/choices.ts';
import oneRockAhead from './puzzles/oneRockAhead.ts';
import redOrClear from './puzzles/redOrClear.ts';
import redTileTurn from './puzzles/redTileTurn.ts';
import rockAndRed from './puzzles/rockAndRed.ts';
import rockNearOrFar from './puzzles/rockNearOrFar.ts';
import threeRedBoards from './puzzles/threeRedBoards.ts';
import twoRocksPath from './puzzles/twoRocksPath.ts';
import ifElseRock from './puzzles/ifElseRock.ts';
import ifElseRedTile from './puzzles/ifElseRedTile.ts';
import repeatUntilFlower from './puzzles/repeatUntilFlower.ts';
import untilFlowerAroundRocks from './puzzles/untilFlowerAroundRocks.ts';

/** Choice puzzles, easiest first. Each one is a step of `robot-choices`. */
export const steps: readonly ChoicePuzzle[] = [
  oneRockAhead,
  rockNearOrFar,
  twoRocksPath,
  redTileTurn,
  threeRedBoards,
  redOrClear,
  rockAndRed,
  ifElseRock,
  ifElseRedTile,
  repeatUntilFlower,
  untilFlowerAroundRocks,
];

export function generateLevel(_seed: number, stepIndex: number): ChoicePuzzle {
  const puzzle = Number.isInteger(stepIndex) ? steps[stepIndex] : undefined;
  if (puzzle === undefined) {
    throw new RangeError(`No choice puzzle at step ${String(stepIndex)}; there are ${String(steps.length)}.`);
  }
  return puzzle;
}

import type { EventPuzzle } from '../../engine/events.ts';
import buildBoth from './puzzles/buildBoth.ts';
import cornerTurn from './puzzles/cornerTurn.ts';
import spaceColor from './puzzles/spaceColor.ts';
import tapAndBloom from './puzzles/tapAndBloom.ts';
import twoSteps from './puzzles/twoSteps.ts';
import upAndAcross from './puzzles/upAndAcross.ts';

/** Event puzzles, easiest first. Each one is a step of `robot-events`. */
export const steps: readonly EventPuzzle[] = [tapAndBloom, twoSteps, cornerTurn, upAndAcross, buildBoth, spaceColor];

export function generateLevel(_seed: number, stepIndex: number): EventPuzzle {
  const puzzle = Number.isInteger(stepIndex) ? steps[stepIndex] : undefined;
  if (puzzle === undefined) {
    throw new RangeError(`No event puzzle at step ${String(stepIndex)}; there are ${String(steps.length)}.`);
  }
  return puzzle;
}

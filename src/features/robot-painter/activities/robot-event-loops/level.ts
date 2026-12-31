import type { EventLoopPuzzle } from '../../engine/events.ts';
import repeatAndColor from './puzzles/repeatAndColor.ts';
import rockTriggerChoice from './puzzles/rockTriggerChoice.ts';
import stairsAndBorder from './puzzles/stairsAndBorder.ts';
import turnAndStamp from './puzzles/turnAndStamp.ts';
import twoCornerShapes from './puzzles/twoCornerShapes.ts';

/** Older-band event puzzles, easiest first. Each one is a step of `robot-event-loops`. */
export const steps: readonly EventLoopPuzzle[] = [
  twoCornerShapes,
  repeatAndColor,
  stairsAndBorder,
  turnAndStamp,
  rockTriggerChoice,
];

export function generateLevel(_seed: number, stepIndex: number): EventLoopPuzzle {
  const puzzle = Number.isInteger(stepIndex) ? steps[stepIndex] : undefined;
  if (puzzle === undefined) {
    throw new RangeError(`No event-loops puzzle at step ${String(stepIndex)}; there are ${String(steps.length)}.`);
  }
  return puzzle;
}

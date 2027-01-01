import type { Puzzle } from '../../engine/puzzle.ts';
import turtleSquare from '../../puzzles/tier-3/turtleSquare.ts';
import triangle from '../../puzzles/tier-3/triangle.ts';
import hexagon from '../../puzzles/tier-3/hexagon.ts';
import fivePointStar from '../../puzzles/tier-3/fivePointStar.ts';
import rowOfSquares from '../../puzzles/tier-3/rowOfSquares.ts';
import squareFlower from '../../puzzles/tier-3/squareFlower.ts';
import twinBoxes from '../../puzzles/tier-3/twinBoxes.ts';
import twoHouses from '../../puzzles/tier-3/twoHouses.ts';
import petalFlower from '../../puzzles/tier-3/petalFlower.ts';
import flowerGarden from '../../puzzles/tier-3/flowerGarden.ts';
import fixTriangleTurn from '../../puzzles/tier-3/fixTriangleTurn.ts';
import fixMissingRepeat from '../../puzzles/tier-3/fixMissingRepeat.ts';
import fixBlockFacing from '../../puzzles/tier-3/fixBlockFacing.ts';
import growingLines from '../../puzzles/tier-3/growingLines.ts';
import squareSpiral from '../../puzzles/tier-3/squareSpiral.ts';
import biggerSteps from '../../puzzles/tier-3/biggerSteps.ts';
import triangleSpiral from '../../puzzles/tier-3/triangleSpiral.ts';
import growingFence from '../../puzzles/tier-3/growingFence.ts';
import orderTurtleFlag from '../../puzzles/tier-3/orderTurtleFlag.ts';
import orderGrowingSteps from '../../puzzles/tier-3/orderGrowingSteps.ts';
import predictNestedDrawing from '../../puzzles/tier-3/predictNestedDrawing.ts';
import predictSpiralDrawing from '../../puzzles/tier-3/predictSpiralDrawing.ts';
import { puzzleAt } from '../../puzzleLevel.ts';

/** The tier-3 puzzles, easiest first. Each one is a step of this activity. */
export const steps: readonly Puzzle[] = [
  turtleSquare,
  triangle,
  hexagon,
  fivePointStar,
  rowOfSquares,
  squareFlower,
  twinBoxes,
  twoHouses,
  petalFlower,
  flowerGarden,
  fixTriangleTurn,
  fixMissingRepeat,
  fixBlockFacing,
  growingLines,
  squareSpiral,
  biggerSteps,
  triangleSpiral,
  growingFence,
  orderTurtleFlag,
  orderGrowingSteps,
  predictNestedDrawing,
  predictSpiralDrawing,
];

/** The puzzle of a step. The seed and band change nothing: every child meets the same puzzles. */
export function generateLevel(_seed: number, stepIndex: number): Puzzle {
  return puzzleAt(steps, stepIndex);
}

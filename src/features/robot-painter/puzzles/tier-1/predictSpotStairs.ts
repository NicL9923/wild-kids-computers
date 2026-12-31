import { draft as d } from '../../engine/program.ts';
import { definePuzzle } from '../../engine/puzzle.ts';
import { arrows } from '../../engine/toolbox.ts';
import { buildProgram } from '../../engine/validate.ts';

/** Tier 1 predict puzzle: follow four stair arrows and tap where the robot stops. */
export default definePuzzle({
  id: 'predictSpotStairs',
  tier: 'tier-1',
  order: 16,
  kind: 'predict',
  canvas: { width: 4, height: 3 },
  start: { x: 1, y: 2 },
  toolbox: arrows(),
  blockLimit: 4,
  solution: buildProgram([d.up(), d.right(), d.up(), d.right()]),
  predict: {
    kind: 'spot',
    spots: [
      { x: 3, y: 0 },
      { x: 1, y: 0 },
      { x: 3, y: 2 },
    ],
  },
});

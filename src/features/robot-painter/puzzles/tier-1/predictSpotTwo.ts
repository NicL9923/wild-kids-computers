import { draft as d } from '../../engine/program.ts';
import { definePuzzle } from '../../engine/puzzle.ts';
import { arrows } from '../../engine/toolbox.ts';
import { buildProgram } from '../../engine/validate.ts';

/** Tier 1 predict puzzle: tap the spot where the robot will stop, then press go. */
export default definePuzzle({
  id: 'predictSpotTwo',
  tier: 'tier-1',
  order: 15,
  kind: 'predict',
  canvas: { width: 4, height: 3 },
  start: { x: 1, y: 2 },
  toolbox: arrows(),
  blockLimit: 3,
  solution: buildProgram([d.up(), d.right(), d.right()]),
  predict: {
    kind: 'spot',
    spots: [
      { x: 1, y: 0 },
      { x: 3, y: 1 },
      { x: 3, y: 3 },
    ],
  },
});

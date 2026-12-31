import { draft as d } from '../../engine/program.ts';
import { definePuzzle } from '../../engine/puzzle.ts';
import { arrows } from '../../engine/toolbox.ts';
import { buildProgram } from '../../engine/validate.ts';

/** Tier 2 predict puzzle: trace a repeat loop and pick where the robot will stop. */
export default definePuzzle({
  id: 'predictRepeatSpot',
  tier: 'tier-2',
  order: 13,
  kind: 'predict',
  canvas: { width: 5, height: 5 },
  start: { x: 1, y: 4 },
  toolbox: [...arrows(), { kind: 'repeat' }],
  blockLimit: 3,
  solution: buildProgram([d.repeat(3, [d.up(), d.right()])]),
  predict: {
    kind: 'spot',
    spots: [
      { x: 1, y: 1 },
      { x: 4, y: 1 },
      { x: 4, y: 4 },
    ],
  },
});

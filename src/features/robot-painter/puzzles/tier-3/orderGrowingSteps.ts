import { draft as d } from '../../engine/program.ts';
import { definePuzzle } from '../../engine/puzzle.ts';
import { colors, turns } from '../../engine/toolbox.ts';
import { buildProgram } from '../../engine/validate.ts';

/** Tier 3 scrambled puzzle: `set size` placed after the repeat instead of before it. */
export default definePuzzle({
  id: 'orderGrowingSteps',
  tier: 'tier-3',
  order: 20,
  kind: 'order',
  canvas: { width: 14, height: 12 },
  start: { x: 6, y: 8, heading: 90 },
  toolbox: [
    { kind: 'forward-size' },
    { kind: 'set-size', values: [2] },
    { kind: 'change-size', deltas: [1] },
    ...turns([90]),
    { kind: 'repeat' },
    ...colors('green'),
  ],
  blockLimit: 6,
  solution: buildProgram([
    d.setSize(2),
    d.color('green'),
    d.repeat(4, [d.forwardSize(), d.turnLeft(90), d.changeSize(1)]),
  ]),
  startingProgram: buildProgram([
    d.color('green'),
    d.repeat(4, [d.forwardSize(), d.turnLeft(90), d.changeSize(1)]),
    d.setSize(2),
  ]),
});

import { discCoverage, forEachInDisc, pressedFlow } from '../dab.ts';
import { clamp } from '../math.ts';
import { hash2 } from '../random.ts';
import { rubOn, toothAt } from '../tooth.ts';
import { defineTip } from '../types.ts';

/** Dusty chalk: soft, powdery, and broken, with a ragged edge. Rubbing packs the dust in. */
export default defineTip({
  id: 'chalk',
  order: 4,
  spacing: 0.15,
  paint(canvas, dab) {
    const radius = dab.size / 2;
    forEachInDisc(dab.x, dab.y, radius, (x, y, distance) => {
      if (distance >= radius + 0.5 || canvas.coverageAt(x, y) === 255) return;
      const tooth = toothAt(x, y);
      const dust = 0.7 + 0.6 * hash2(x, y, 12);
      const share = (0.018 + 0.2 * clamp((tooth - 0.2) * 1.4, 0, 1)) * dust * pressedFlow(dab.pressure);
      // The same grain, read from somewhere else, frays the edge.
      const edge = discCoverage(radius * (0.75 + 0.25 * toothAt(x + 97, y + 31)), distance);
      rubOn(canvas, x, y, edge, share, dab.index === 0, dab.color);
    });
  },
});

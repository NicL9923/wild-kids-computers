import { discCoverage, forEachInDisc, pressedFlow } from '../dab.ts';
import { clamp } from '../math.ts';
import { hash2 } from '../random.ts';
import { rubOn, toothAt } from '../tooth.ts';
import { defineTip } from '../types.ts';

/** A wax crayon: waxy and dense, with slanted streaks, and flecks of paper until they are rubbed in. */
export default defineTip({
  id: 'crayon',
  order: 5,
  spacing: 0.12,
  paint(canvas, dab) {
    const radius = dab.size / 2;
    forEachInDisc(dab.x, dab.y, radius, (x, y, distance) => {
      if (distance >= radius + 0.5 || canvas.coverageAt(x, y) === 255) return;
      // Streaks run along a slant: each 3 px wide slanted lane has its own strength.
      const lane = hash2(Math.floor((x + y * 2) / 3), 0, 21);
      const tooth = toothAt(x, y);
      // All but the deepest hollows take the wax at once.
      const wax = (0.022 + 0.6 * clamp((tooth - 0.15) * 1.6, 0, 1)) * (lane < 0.3 ? 0.5 : 1);
      const share = wax * pressedFlow(dab.pressure);
      const edge = discCoverage(radius * (0.9 + 0.1 * lane), distance);
      rubOn(canvas, x, y, edge, share, dab.index === 0, dab.color);
    });
  },
});

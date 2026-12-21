import { discCoverage, forEachInDisc } from '../dab.ts';
import { partnerTone, patternCoverage } from '../patterns.ts';
import { defineTip } from '../types.ts';

/** A round brush that paints zigzag in the chosen color and a second tone. */
export default defineTip({
  id: 'zigzag',
  order: 12,
  spacing: 0.1,
  paint(canvas, dab) {
    const radius = dab.size / 2;
    const { r: cr, g: cg, b: cb, a: ca } = dab.color;
    const { r: pr, g: pg, b: pb } = partnerTone(dab.color);
    const dr = cr - pr;
    const dg = cg - pg;
    const db = cb - pb;
    forEachInDisc(dab.x, dab.y, radius, (x, y, distance) => {
      if (canvas.coverageAt(x, y) === 255) return;
      const coverage = discCoverage(radius, distance);
      if (coverage <= 0) return;
      const u = patternCoverage('zigzag', x, y);
      canvas.put(x, y, coverage, Math.round(pr + dr * u), Math.round(pg + dg * u), Math.round(pb + db * u), ca);
    });
  },
});

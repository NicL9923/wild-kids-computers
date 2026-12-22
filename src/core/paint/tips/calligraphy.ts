import { forEachInDisc, pressedWidth } from '../dab.ts';
import { clamp } from '../math.ts';
import { defineTip } from '../types.ts';

// The nib is an ellipse slanted 45 degrees, so the line is thick one way and thin the other.
const SLANT = Math.SQRT1_2;

/** A flat pen nib. Lines get thick and thin as the stroke turns. */
export default defineTip({
  id: 'calligraphy',
  order: 7,
  spacing: 0.05,
  paint(canvas, dab) {
    const size = dab.size * pressedWidth(dab.pressure);
    const long = size / 2;
    const short = Math.max(1, size / 8);
    const longSq = long * long;
    const shortSq = short * short;
    const { r, g, b, a } = dab.color;
    // Sweep the nib from where it was to where it is, so its sharp ends leave no teeth. Seen with
    // the short axis stretched, the nib is a circle and the sweep is a straight segment.
    const stretch = long / short;
    // A mirrored stroke holds the nib slanted the other way.
    const facing = dab.mirrored === true ? -1 : 1;
    const backX = (dab.fromX - dab.x) * facing;
    const backY = dab.fromY - dab.y;
    const backU = (backX + backY) * SLANT;
    const backV = (backY - backX) * SLANT;
    const backLengthSq = backU * backU + backV * stretch * (backV * stretch);
    const reach = long + Math.sqrt(backX * backX + backY * backY) / 2;
    forEachInDisc(dab.x + (backX * facing) / 2, dab.y + backY / 2, reach, (x, y) => {
      if (canvas.coverageAt(x, y) === 255) return;
      const dx = (x + 0.5 - dab.x) * facing;
      const dy = y + 0.5 - dab.y;
      let u = (dx + dy) * SLANT;
      let v = (dy - dx) * SLANT;
      if (backLengthSq > 0) {
        const along = clamp((u * backU + v * stretch * (backV * stretch)) / backLengthSq, 0, 1);
        u -= along * backU;
        v -= along * backV;
      }
      // Distance to the ellipse edge, from the implicit function and its gradient.
      const f = (u * u) / longSq + (v * v) / shortSq - 1;
      const gu = u / longSq;
      const gv = v / shortSq;
      const gradient = 2 * Math.sqrt(gu * gu + gv * gv);
      const edge = gradient === 0 ? -1 : f / gradient;
      canvas.put(x, y, Math.round(clamp(0.5 - edge, 0, 1) * 255), r, g, b, a);
    });
  },
});

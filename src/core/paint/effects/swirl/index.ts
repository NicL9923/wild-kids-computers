import { trailStroke } from '../../dab.ts';
import { blendPixel } from '../../color.ts';
import { clipRect, EMPTY_RECT, rectFromBounds } from '../../rect.ts';
import { defineEffect } from '../../types.ts';

/** How far the center of a dab turns, in radians. The edge does not turn, so the swirl blends in. */
const TWIST = 1.4;

// Same range-reduction constants as math.ts so cos/sin match math.ts bit-for-bit without allocating { r, q }.
const PIO2_HI = 1.5707963267341256;
const PIO2_LO = 6.077100506506192e-11;
const TWO_OVER_PI = 0.6366197723675814;

function sinKernel(x: number, z: number): number {
  return (
    x +
    x *
      z *
      (-1 / 6 +
        z *
          (1 / 120 +
            z * (-1 / 5040 + z * (1 / 362880 + z * (-1 / 39916800 + z * (1 / 6227020800 + z * (-1 / 1307674368000)))))))
  );
}

function cosKernel(z: number): number {
  return (
    1 +
    z *
      (-1 / 2 +
        z *
          (1 / 24 +
            z *
              (-1 / 720 +
                z *
                  (1 / 40320 +
                    z * (-1 / 3628800 + z * (1 / 479001600 + z * (-1 / 87178291200 + z * (1 / 20922789888000))))))))
  );
}

let copyScratch = new Uint8ClampedArray(0);
let copyU32 = new Uint32Array(0);

/** Twists the picture under the brush, like stirring paint with a finger. */
export default defineEffect({
  id: 'swirl',
  order: 1,
  group: 'distort',
  stroke: (ctx) =>
    trailStroke(ctx, ctx.settings.size * 0.2, (dab) => {
      const radius = dab.size / 2;
      const { doc, change } = ctx;
      const area = clipRect(
        rectFromBounds(dab.x - radius - 1, dab.y - radius - 1, dab.x + radius + 1, dab.y + radius + 1),
        doc.width,
        doc.height,
      );
      if (area.width <= 0 || area.height <= 0) return EMPTY_RECT;
      change.touch(area);
      // Sample from a copy of the area, so pixels already moved by this dab are not moved again.
      const srcWidth = area.width;
      const srcHeight = area.height;
      const srcRowBytes = srcWidth * 4;
      const copyLength = srcRowBytes * srcHeight;
      if (copyScratch.length < copyLength) {
        copyScratch = new Uint8ClampedArray(copyLength);
        copyU32 = new Uint32Array(copyScratch.buffer);
      }
      const srcData = copyScratch;
      const srcPixels = copyU32;
      const data = doc.paint.data;
      const docWidth = doc.width;
      for (let y = 0; y < srcHeight; y++) {
        const start = ((area.y + y) * docWidth + area.x) * 4;
        srcData.set(data.subarray(start, start + srcRowBytes), y * srcRowBytes);
      }
      const radiusSquared = radius * radius;
      const invRadius = 1 / radius;
      const endY = area.y + srcHeight;
      const areaEndX = area.x + srcWidth;
      const originX = dab.x - area.x - 0.5;
      const originY = dab.y - area.y - 0.5;
      for (let y = area.y; y < endY; y++) {
        const dy = y + 0.5 - dab.y;
        const room = radiusSquared - dy * dy;
        if (room <= 0) continue;
        const half = Math.sqrt(room);
        const xStart = Math.max(area.x, Math.floor(dab.x - half - 0.5));
        const xEnd = Math.min(areaEndX, Math.ceil(dab.x + half));
        const rowOffset = y * docWidth;
        for (let x = xStart; x < xEnd; x++) {
          const dx = x + 0.5 - dab.x;
          const squared = dx * dx + dy * dy;
          if (squared >= radiusSquared) continue;
          const distance = Math.sqrt(squared);
          const falloff = 1 - distance * invRadius;
          const angle = TWIST * falloff * falloff;
          // Single range reduction and polynomial evaluation shared by cos and sin (angle is in [0, 1.4]).
          const q = Math.round(angle * TWO_OVER_PI);
          const rad = angle - q * PIO2_HI - q * PIO2_LO;
          const z = rad * rad;
          let c: number;
          let s: number;
          if (q === 0) {
            c = cosKernel(z);
            s = sinKernel(rad, z);
          } else {
            c = -sinKernel(rad, z);
            s = cosKernel(z);
          }
          // Read from the point that turns onto this pixel.
          const sx = dx * c + dy * s + originX;
          const sy = dy * c - dx * s + originY;
          const x0 = Math.floor(sx);
          const y0 = Math.floor(sy);
          if (x0 < -1 || y0 < -1 || x0 >= srcWidth || y0 >= srcHeight) continue;
          const x1 = x0 + 1;
          const y1 = y0 + 1;
          const di = (rowOffset + x) * 4;
          if (x0 >= 0 && y0 >= 0 && x1 < srcWidth && y1 < srcHeight) {
            const p00 = y0 * srcWidth + x0;
            const p01 = p00 + srcWidth;
            const v00 = srcPixels[p00] ?? 0;
            if (v00 === srcPixels[p00 + 1] && v00 === srcPixels[p01] && v00 === srcPixels[p01 + 1]) {
              const i00 = p00 * 4;
              if ((srcData[i00 + 3] ?? 0) === 255) {
                data[di] = srcData[i00] ?? 0;
                data[di + 1] = srcData[i00 + 1] ?? 0;
                data[di + 2] = srcData[i00 + 2] ?? 0;
                data[di + 3] = 255;
                continue;
              }
            }
            const fx = sx - x0;
            const fy = sy - y0;
            const omfx = 1 - fx;
            const omfy = 1 - fy;
            const i00 = p00 * 4;
            const i10 = i00 + 4;
            const i01 = p01 * 4;
            const i11 = i01 + 4;
            const a00 = srcData[i00 + 3] ?? 0;
            const a10 = srcData[i10 + 3] ?? 0;
            const a01 = srcData[i01 + 3] ?? 0;
            const a11 = srcData[i11 + 3] ?? 0;
            const w00 = omfx * omfy * a00;
            const w10 = fx * omfy * a10;
            const w01 = omfx * fy * a01;
            const w11 = fx * fy * a11;
            const alpha = w00 + w10 + w01 + w11;
            if (alpha < 0.5) continue;
            const k = 1 / alpha;
            const r =
              ((srcData[i00] ?? 0) * w00 +
                (srcData[i10] ?? 0) * w10 +
                (srcData[i01] ?? 0) * w01 +
                (srcData[i11] ?? 0) * w11) *
              k;
            const g =
              ((srcData[i00 + 1] ?? 0) * w00 +
                (srcData[i10 + 1] ?? 0) * w10 +
                (srcData[i01 + 1] ?? 0) * w01 +
                (srcData[i11 + 1] ?? 0) * w11) *
              k;
            const b =
              ((srcData[i00 + 2] ?? 0) * w00 +
                (srcData[i10 + 2] ?? 0) * w10 +
                (srcData[i01 + 2] ?? 0) * w01 +
                (srcData[i11 + 2] ?? 0) * w11) *
              k;
            if ((a00 & a10 & a01 & a11) === 255) {
              data[di] = Math.round(r);
              data[di + 1] = Math.round(g);
              data[di + 2] = Math.round(b);
              data[di + 3] = 255;
            } else {
              blendPixel(data, di, Math.round(r), Math.round(g), Math.round(b), Math.round(alpha));
            }
            continue;
          }
          const fx = sx - x0;
          const fy = sy - y0;
          const omfx = 1 - fx;
          const omfy = 1 - fy;
          let r = 0;
          let g = 0;
          let b = 0;
          let alpha = 0;
          const w00 = omfx * omfy;
          if (w00 !== 0 && x0 >= 0 && y0 >= 0) {
            const i00 = (y0 * srcWidth + x0) * 4;
            const sa = ((srcData[i00 + 3] ?? 0) / 255) * w00;
            r += (srcData[i00] ?? 0) * sa;
            g += (srcData[i00 + 1] ?? 0) * sa;
            b += (srcData[i00 + 2] ?? 0) * sa;
            alpha += 255 * sa;
          }
          const w10 = fx * omfy;
          if (w10 !== 0 && y0 >= 0 && x1 < srcWidth) {
            const i10 = (y0 * srcWidth + x1) * 4;
            const sa = ((srcData[i10 + 3] ?? 0) / 255) * w10;
            r += (srcData[i10] ?? 0) * sa;
            g += (srcData[i10 + 1] ?? 0) * sa;
            b += (srcData[i10 + 2] ?? 0) * sa;
            alpha += 255 * sa;
          }
          const w01 = omfx * fy;
          if (w01 !== 0 && x0 >= 0 && y1 < srcHeight) {
            const i01 = (y1 * srcWidth + x0) * 4;
            const sa = ((srcData[i01 + 3] ?? 0) / 255) * w01;
            r += (srcData[i01] ?? 0) * sa;
            g += (srcData[i01 + 1] ?? 0) * sa;
            b += (srcData[i01 + 2] ?? 0) * sa;
            alpha += 255 * sa;
          }
          const w11 = fx * fy;
          if (w11 !== 0 && x1 < srcWidth && y1 < srcHeight) {
            const i11 = (y1 * srcWidth + x1) * 4;
            const sa = ((srcData[i11 + 3] ?? 0) / 255) * w11;
            r += (srcData[i11] ?? 0) * sa;
            g += (srcData[i11 + 1] ?? 0) * sa;
            b += (srcData[i11 + 2] ?? 0) * sa;
            alpha += 255 * sa;
          }
          if (alpha < 0.5) continue;
          const k = 255 / alpha;
          blendPixel(data, di, Math.round(r * k), Math.round(g * k), Math.round(b * k), Math.round(alpha));
        }
      }
      return area;
    }),
});

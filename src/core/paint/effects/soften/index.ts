import { trailStroke } from '../../dab.ts';
import { clipRect, EMPTY_RECT, growRect, isEmptyRect, rectFromBounds } from '../../rect.ts';
import { defineEffect } from '../../types.ts';

/** Distance between dabs as a fraction of the size. */
const SPACING = 0.25;
/** The blur reaches this far, as a fraction of the size, and at least MIN_REACH pixels. */
const REACH = 0.05;
const MIN_REACH = 2;

let copyScratch = new Uint8ClampedArray(0);
let sharpScratch = new Float32Array(0);
let rowsScratch = new Float32Array(0);
let blurredScratch = new Float32Array(0);

/**
 * Averages each pixel of a width-wide RGBA buffer with its neighbors up to reach away, along rows
 * or along columns. Near the edge it averages only the pixels that exist, so the edge of the
 * canvas does not darken.
 */
function boxBlur(
  source: Float32Array,
  target: Float32Array,
  width: number,
  height: number,
  reach: number,
  horizontal: boolean,
): void {
  const lines = horizontal ? height : width;
  const length = horizontal ? width : height;
  const step = horizontal ? 4 : width * 4;
  const lineStep = horizontal ? width * 4 : 4;
  for (let line = 0; line < lines; line++) {
    const base = line * lineStep;
    for (let channel = 0; channel < 4; channel++) {
      let sum = 0;
      let count = 0;
      for (let k = 0; k < Math.min(reach, length); k++) {
        sum += source[base + k * step + channel] ?? 0;
        count += 1;
      }
      for (let n = 0; n < length; n++) {
        const enter = n + reach;
        if (enter < length) {
          sum += source[base + enter * step + channel] ?? 0;
          count += 1;
        }
        const leave = n - reach - 1;
        if (leave >= 0) {
          sum -= source[base + leave * step + channel] ?? 0;
          count -= 1;
        }
        target[base + n * step + channel] = sum / count;
      }
    }
  }
}

/** Softens the picture under the brush, like breathing on a window. Going over a spot again softens it more. */
export default defineEffect({
  id: 'soften',
  order: 7,
  group: 'distort',
  stroke: (ctx) => {
    const reach = Math.max(MIN_REACH, Math.round(ctx.settings.size * REACH));
    const { doc, change } = ctx;
    return trailStroke(ctx, ctx.settings.size * SPACING, (dab) => {
      const radius = dab.size / 2;
      if (!(radius > 0)) return EMPTY_RECT;
      const area = clipRect(
        rectFromBounds(dab.x - radius, dab.y - radius, dab.x + radius, dab.y + radius),
        doc.width,
        doc.height,
      );
      if (isEmptyRect(area)) return EMPTY_RECT;
      const copyArea = clipRect(growRect(area, reach), doc.width, doc.height);
      const { width, height } = copyArea;
      const rowBytes = width * 4;
      const byteCount = rowBytes * height;
      if (copyScratch.length < byteCount) copyScratch = new Uint8ClampedArray(byteCount);
      if (sharpScratch.length < byteCount) {
        sharpScratch = new Float32Array(byteCount);
        rowsScratch = new Float32Array(byteCount);
        blurredScratch = new Float32Array(byteCount);
      }
      const copyData = copyScratch;
      const data = doc.paint.data;
      const docWidth = doc.width;
      for (let y = 0; y < height; y++) {
        const start = ((copyArea.y + y) * docWidth + copyArea.x) * 4;
        copyData.set(data.subarray(start, start + rowBytes), y * rowBytes);
      }
      // Premultiplied, so a transparent neighbor does not bleed its hidden color in.
      const sharp = sharpScratch;
      for (let i = 0; i < byteCount; i += 4) {
        const alpha = (copyData[i + 3] ?? 0) / 255;
        sharp[i] = (copyData[i] ?? 0) * alpha;
        sharp[i + 1] = (copyData[i + 1] ?? 0) * alpha;
        sharp[i + 2] = (copyData[i + 2] ?? 0) * alpha;
        sharp[i + 3] = copyData[i + 3] ?? 0;
      }
      const rows = rowsScratch;
      const blurred = blurredScratch;
      boxBlur(sharp, rows, width, height, reach, true);
      boxBlur(rows, blurred, width, height, reach, false);
      change.touch(area);
      const radiusSquared = radius * radius;
      const endY = area.y + area.height;
      const areaEndX = area.x + area.width;
      for (let y = area.y; y < endY; y++) {
        const dy = y + 0.5 - dab.y;
        const room = radiusSquared - dy * dy;
        if (room <= 0) continue;
        const half = Math.sqrt(room);
        const xStart = Math.max(area.x, Math.floor(dab.x - half - 0.5));
        const xEnd = Math.min(areaEndX, Math.ceil(dab.x + half));
        const rowBase = (y - copyArea.y) * width;
        const docRowBase = y * docWidth;
        for (let x = xStart; x < xEnd; x++) {
          const dx = x + 0.5 - dab.x;
          const squared = dx * dx + dy * dy;
          if (squared >= radiusSquared) continue;
          const distance = Math.sqrt(squared);
          const t = 1 - distance / radius;
          const amount = t * t * (3 - 2 * t);
          const c = (rowBase + (x - copyArea.x)) * 4;
          const alpha = (sharp[c + 3] ?? 0) + ((blurred[c + 3] ?? 0) - (sharp[c + 3] ?? 0)) * amount;
          if (alpha < 0.5) continue;
          const i = (docRowBase + x) * 4;
          const k = 255 / alpha;
          for (let channel = 0; channel < 3; channel++) {
            const before = sharp[c + channel] ?? 0;
            data[i + channel] = Math.round((before + ((blurred[c + channel] ?? 0) - before) * amount) * k);
          }
          data[i + 3] = Math.round(alpha);
        }
      }
      return area;
    });
  },
});

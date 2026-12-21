import { blendPixel } from '../../color.ts';
import { cos, degreesToRadians, sin } from '../../math.ts';
import { clipRect, EMPTY_RECT, rectFromBounds, type Rect } from '../../rect.ts';
import type { Surface } from '../../surface.ts';
import { downscale } from '../../thumbnail.ts';
import type { StampSettings } from '../../types.ts';

/** Cosine and sine of a rotation in degrees, exact at quarter turns so a square stamp stays crisp. */
function turn(degrees: number): { c: number; s: number } {
  const quarter = ((degrees % 360) + 360) % 360;
  if (quarter === 0) return { c: 1, s: 0 };
  if (quarter === 90) return { c: 0, s: 1 };
  if (quarter === 180) return { c: -1, s: 0 };
  if (quarter === 270) return { c: 0, s: -1 };
  const radians = degreesToRadians(degrees);
  return { c: cos(radians), s: sin(radians) };
}

/**
 * The stamp bitmap at the size it will be drawn. A stamp drawn smaller than its bitmap is
 * averaged down first, because bilinear sampling alone would skip pixels and shimmer.
 */
export function sizedBitmap(bitmap: Surface, size: number): { source: Surface; scale: number } {
  const scale = size / Math.max(bitmap.width, bitmap.height);
  if (scale >= 1) return { source: bitmap, scale };
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const source = downscale(bitmap, width, height);
  return { source, scale: size / Math.max(width, height) };
}

/**
 * Draws a sized stamp centered at (cx, cy), flipped and then rotated clockwise. Returns the
 * rectangle it may have changed. touch is called with that rectangle before any pixel changes.
 */
export function placeStamp(
  target: Surface,
  source: Surface,
  scale: number,
  stamp: Pick<StampSettings, 'rotation' | 'flipX' | 'flipY'>,
  cx: number,
  cy: number,
  touch: (rect: Rect) => void,
): Rect {
  const { c, s } = turn(stamp.rotation);
  const halfWidth = (source.width * scale) / 2;
  const halfHeight = (source.height * scale) / 2;
  const reachX = Math.abs(halfWidth * c) + Math.abs(halfHeight * s) + 1;
  const reachY = Math.abs(halfWidth * s) + Math.abs(halfHeight * c) + 1;
  const area = clipRect(
    rectFromBounds(cx - reachX, cy - reachY, cx + reachX, cy + reachY),
    target.width,
    target.height,
  );
  if (area.width <= 0 || area.height <= 0) return EMPTY_RECT;
  touch(area);
  const srcWidth = source.width;
  const srcHeight = source.height;
  const srcData = source.data;
  const srcCenterX = srcWidth / 2 - 0.5;
  const srcCenterY = srcHeight / 2 - 0.5;
  const srcRowBytes = srcWidth * 4;
  const targetWidth = target.width;
  const flipX = stamp.flipX ? -1 : 1;
  const flipY = stamp.flipY ? -1 : 1;
  const data = target.data;
  const endY = area.y + area.height;
  const endX = area.x + area.width;
  for (let y = area.y; y < endY; y++) {
    const dy = y + 0.5 - cy;
    const rowOffset = y * targetWidth;
    for (let x = area.x; x < endX; x++) {
      const dx = x + 0.5 - cx;
      // Undo the rotation, then the flip, then the scale, to find the source point.
      const sx = ((dx * c + dy * s) * flipX) / scale + srcCenterX;
      const sy = ((dy * c - dx * s) * flipY) / scale + srcCenterY;
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      if (x0 < -1 || y0 < -1 || x0 >= srcWidth || y0 >= srcHeight) continue;
      const fx = sx - x0;
      const fy = sy - y0;
      const omfx = 1 - fx;
      const omfy = 1 - fy;
      let r = 0;
      let g = 0;
      let b = 0;
      let alpha = 0;
      const x1 = x0 + 1;
      const y1 = y0 + 1;
      if (x0 >= 0 && y0 >= 0 && x1 < srcWidth && y1 < srcHeight) {
        const i00 = (y0 * srcWidth + x0) * 4;
        const w00 = omfx * omfy;
        if (w00 !== 0) {
          const sa = ((srcData[i00 + 3] ?? 0) / 255) * w00;
          r += (srcData[i00] ?? 0) * sa;
          g += (srcData[i00 + 1] ?? 0) * sa;
          b += (srcData[i00 + 2] ?? 0) * sa;
          alpha += 255 * sa;
        }
        const w10 = fx * omfy;
        if (w10 !== 0) {
          const i10 = i00 + 4;
          const sa = ((srcData[i10 + 3] ?? 0) / 255) * w10;
          r += (srcData[i10] ?? 0) * sa;
          g += (srcData[i10 + 1] ?? 0) * sa;
          b += (srcData[i10 + 2] ?? 0) * sa;
          alpha += 255 * sa;
        }
        const w01 = omfx * fy;
        if (w01 !== 0) {
          const i01 = i00 + srcRowBytes;
          const sa = ((srcData[i01 + 3] ?? 0) / 255) * w01;
          r += (srcData[i01] ?? 0) * sa;
          g += (srcData[i01 + 1] ?? 0) * sa;
          b += (srcData[i01 + 2] ?? 0) * sa;
          alpha += 255 * sa;
        }
        const w11 = fx * fy;
        if (w11 !== 0) {
          const i11 = i00 + srcRowBytes + 4;
          const sa = ((srcData[i11 + 3] ?? 0) / 255) * w11;
          r += (srcData[i11] ?? 0) * sa;
          g += (srcData[i11 + 1] ?? 0) * sa;
          b += (srcData[i11 + 2] ?? 0) * sa;
          alpha += 255 * sa;
        }
      } else {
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
      }
      if (alpha < 0.5) continue;
      const unpremultiply = 255 / alpha;
      blendPixel(
        data,
        (rowOffset + x) * 4,
        Math.round(r * unpremultiply),
        Math.round(g * unpremultiply),
        Math.round(b * unpremultiply),
        Math.round(alpha),
      );
    }
  }
  return area;
}

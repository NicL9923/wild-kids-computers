import { blendPixel, type Color } from '../../color.ts';
import { MASK_WALL_ALPHA, type PaintDocument } from '../../document.ts';
import type { Change } from '../../history.ts';
import { clamp } from '../../math.ts';
import { patternCoverage } from '../../patterns.ts';
import { EMPTY_RECT, clipRect, growRect, type Rect } from '../../rect.ts';
import type { FillStyle } from '../../types.ts';
import { pouredAt, remember, stillPoured, type Shader } from './memory.ts';

/**
 * Flood fill.
 *
 * The region is every pixel connected to the clicked one through its four sides. Four-way
 * connection means a diagonal line one pixel thick still holds the paint in. What counts as
 * part of it depends on the paper:
 *
 * - On a coloring page, everything up to the lines of the mask, whatever is painted there. The
 *   bucket colors a whole shape, over crayon, spray, or an earlier pattern. A press on a line
 *   takes the nearest shape.
 * - On a fade or pattern the bucket poured before, that shape as it was poured; see memory.ts.
 * - Otherwise, the pixels whose color is close to the clicked color.
 *
 * Two touches keep edges clean. Under the line art, the fill grows one pixel into the wall,
 * so no paper shows between the paint and a line. Next to an antialiased painted edge, the
 * pixel is unmixed: it was the old color blended with the line color, and becomes the fill
 * color blended with the same line color.
 */

/** Largest sum of the red, green, and blue differences from the clicked color that still fills. */
export const FILL_TOLERANCE = 96;
/** How far, in pixels, a press on a line looks for open paper: a little more than the widest line. */
const NEAR_LINE = 24;

interface RegionScratch {
  readonly stamps: Uint32Array;
  gen: number;
}

const regions = new WeakMap<PaintDocument, RegionScratch>();

function regionScratch(doc: PaintDocument): { stamps: Uint32Array; inStamp: number; edgeStamp: number } {
  let entry = regions.get(doc);
  if (entry === undefined) {
    entry = { stamps: new Uint32Array(doc.width * doc.height), gen: 0 };
    regions.set(doc, entry);
  }
  if (entry.gen >= 0xffff_fff0) {
    entry.stamps.fill(0);
    entry.gen = 0;
  }
  entry.gen += 2;
  return { stamps: entry.stamps, inStamp: entry.gen, edgeStamp: entry.gen + 1 };
}

function shaderFor(style: FillStyle, color: Color, seedX: number, seedY: number, bounds: Rect): Shader {
  switch (style.kind) {
    case 'solid':
      return (_x, _y, out) => {
        out[0] = color.r;
        out[1] = color.g;
        out[2] = color.b;
      };
    case 'gradient': {
      const { to } = style;
      let span: (x: number, y: number) => number;
      if (style.direction === 'vertical') {
        const height = Math.max(1, bounds.height - 1);
        span = (_x, y) => (y - bounds.y) / height;
      } else {
        const dx = Math.max(Math.abs(bounds.x - seedX), Math.abs(bounds.x + bounds.width - 1 - seedX));
        const dy = Math.max(Math.abs(bounds.y - seedY), Math.abs(bounds.y + bounds.height - 1 - seedY));
        const reach = Math.max(1, Math.sqrt(dx * dx + dy * dy));
        span = (x, y) => Math.sqrt((x - seedX) * (x - seedX) + (y - seedY) * (y - seedY)) / reach;
      }
      return (x, y, out) => {
        const t = clamp(span(x, y), 0, 1);
        out[0] = Math.round(color.r + (to.r - color.r) * t);
        out[1] = Math.round(color.g + (to.g - color.g) * t);
        out[2] = Math.round(color.b + (to.b - color.b) * t);
      };
    }
    case 'pattern': {
      const { background, pattern } = style;
      return (x, y, out) => {
        const t = patternCoverage(pattern, x, y);
        out[0] = Math.round(background.r + (color.r - background.r) * t);
        out[1] = Math.round(background.g + (color.g - background.g) * t);
        out[2] = Math.round(background.b + (color.b - background.b) * t);
      };
    }
  }
}

/** The pixel closest to (x, y) that is not part of a line, if one is near. */
function nearestOpen(mask: Uint8ClampedArray, width: number, height: number, x: number, y: number): number | null {
  let best: number | null = null;
  let bestDistance = NEAR_LINE * NEAR_LINE + 1;
  for (let py = Math.max(0, y - NEAR_LINE); py <= Math.min(height - 1, y + NEAR_LINE); py++) {
    for (let px = Math.max(0, x - NEAR_LINE); px <= Math.min(width - 1, x + NEAR_LINE); px++) {
      const distance = (px - x) * (px - x) + (py - y) * (py - y);
      if (distance >= bestDistance || (mask[(py * width + px) * 4 + 3] ?? 0) >= MASK_WALL_ALPHA) continue;
      best = py * width + px;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * Fills the region around (x, y) and returns the changed rectangle. Clicking off the picture or
 * deep inside a line changes nothing, and so does a fill that leaves every pixel as it was.
 */
export function floodFill(
  doc: PaintDocument,
  change: Change,
  x: number,
  y: number,
  color: Color,
  style: FillStyle,
): Rect {
  const { width, height } = doc;
  const seedX = Math.floor(x);
  const seedY = Math.floor(y);
  if (seedX < 0 || seedY < 0 || seedX >= width || seedY >= height) return EMPTY_RECT;
  const data = doc.paint.data;
  const wall = doc.mask?.data;
  let seed = seedY * width + seedX;
  if (wall !== undefined && (wall[seed * 4 + 3] ?? 0) >= MASK_WALL_ALPHA) {
    const open = nearestOpen(wall, width, height, seedX, seedY);
    if (open === null) return EMPTY_RECT;
    seed = open;
  }
  const poured = wall === undefined ? pouredAt(doc, seedX, seedY) : undefined;
  const sr = data[seed * 4] ?? 0;
  const sg = data[seed * 4 + 1] ?? 0;
  const sb = data[seed * 4 + 2] ?? 0;
  // On open paper a plain color already there needs no work. A coloring page or a remembered
  // shape can hold other colors beyond the press, so those are poured and then compared.
  const plain = wall === undefined && poured === undefined && style.kind === 'solid' && color.a === 255;
  if (plain && color.r === sr && color.g === sg && color.b === sb) return EMPTY_RECT;

  const { stamps, inStamp, edgeStamp } = regionScratch(doc);
  const before = new Int32Array(3);
  // Lazily test pixels as the scanline flood visits them, using generation stamps so no full-canvas
  // scan or trailing clear is needed.
  const canFill = (p: number): boolean => {
    const i = p * 4;
    if (wall !== undefined) return (wall[i + 3] ?? 0) < MASK_WALL_ALPHA;
    if (poured !== undefined) return stillPoured(doc, poured, p % width, Math.floor(p / width), before);
    let dr = (data[i] ?? 0) - sr;
    if (dr < 0) dr = -dr;
    let dg = (data[i + 1] ?? 0) - sg;
    if (dg < 0) dg = -dg;
    let db = (data[i + 2] ?? 0) - sb;
    if (db < 0) db = -db;
    return dr + dg + db <= FILL_TOLERANCE;
  };
  const edgePixels: number[] = [];
  const markEdge = (p: number): void => {
    stamps[p] = edgeStamp;
    edgePixels.push(p);
  };

  // Scanline flood: fill a whole run, then look for runs in the rows above and below it.
  let minX = seed % width;
  let maxX = minX;
  let minY = Math.floor(seed / width);
  let maxY = minY;
  const stack: number[] = [seed];
  while (stack.length > 0) {
    const start = stack.pop() ?? 0;
    if ((stamps[start] ?? 0) >= inStamp) continue;
    const ry = Math.floor(start / width);
    const row = ry * width;
    let left = start - row;
    while (left > 0) {
      const q = row + left - 1;
      if ((stamps[q] ?? 0) >= inStamp) break;
      if (!canFill(q)) {
        markEdge(q);
        break;
      }
      left--;
    }
    let right = start - row;
    while (right < width - 1) {
      const q = row + right + 1;
      if ((stamps[q] ?? 0) >= inStamp) break;
      if (!canFill(q)) {
        markEdge(q);
        break;
      }
      right++;
    }
    stamps.fill(inStamp, row + left, row + right + 1);
    if (left < minX) minX = left;
    if (right > maxX) maxX = right;
    if (ry < minY) minY = ry;
    if (ry > maxY) maxY = ry;
    for (let side = -1; side <= 1; side += 2) {
      if (ry + side < 0 || ry + side >= height) continue;
      const from = row + side * width + left;
      const to = row + side * width + right;
      let inRun = false;
      for (let q = from; q <= to; q++) {
        if ((stamps[q] ?? 0) < inStamp) {
          if (canFill(q)) {
            if (!inRun) stack.push(q);
            inRun = true;
          } else {
            markEdge(q);
            inRun = false;
          }
        } else {
          inRun = false;
        }
      }
    }
  }

  const bounds = { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
  const area = clipRect(growRect(bounds, 1), width, height);
  change.touch(area);
  const shade = shaderFor(style, color, seedX, seedY, bounds);
  const fill = new Int32Array(3);
  const alpha = color.a;

  // Edge pixels first, while every neighbor still has its old color.
  const edges: number[] = [];
  for (const p of edgePixels) {
    const px = p % width;
    const py = (p - px) / width;
    shade(px, py, fill);
    const fr = fill[0] ?? 0;
    const fg = fill[1] ?? 0;
    const fb = fill[2] ?? 0;
    if (wall !== undefined && (wall[p * 4 + 3] ?? 0) >= MASK_WALL_ALPHA) {
      edges.push(p, fr, fg, fb, alpha);
      continue;
    }
    // The pixel is the old color S blended with some edge color L by an unknown amount c.
    // Take L from the neighbor least like S, and c from where the pixel sits between them.
    // In a remembered shape the old color differs from pixel to pixel.
    let or = sr;
    let og = sg;
    let ob = sb;
    if (poured !== undefined) {
      poured.shade(px, py, before);
      or = before[0] ?? 0;
      og = before[1] ?? 0;
      ob = before[2] ?? 0;
    }
    const i = p * 4;
    const pr = data[i] ?? 0;
    const pg = data[i + 1] ?? 0;
    const pb = data[i + 2] ?? 0;
    let lr = pr;
    let lg = pg;
    let lb = pb;
    let farthest = -1;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = px + dx;
        const ny = py + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const q = ny * width + nx;
        if (stamps[q] === inStamp) continue;
        const j = q * 4;
        const d = Math.abs((data[j] ?? 0) - or) + Math.abs((data[j + 1] ?? 0) - og) + Math.abs((data[j + 2] ?? 0) - ob);
        if (d > farthest) {
          farthest = d;
          lr = data[j] ?? 0;
          lg = data[j + 1] ?? 0;
          lb = data[j + 2] ?? 0;
        }
      }
    }
    const er = lr - or;
    const eg = lg - og;
    const eb = lb - ob;
    const lengthSquared = er * er + eg * eg + eb * eb;
    if (lengthSquared === 0) continue;
    const c = clamp(((pr - or) * er + (pg - og) * eg + (pb - ob) * eb) / lengthSquared, 0, 1);
    if (c >= 1) continue;
    const keep = 1 - c;
    edges.push(
      p,
      clamp(Math.round(pr + (fr - or) * keep), 0, 255),
      clamp(Math.round(pg + (fg - og) * keep), 0, 255),
      clamp(Math.round(pb + (fb - ob) * keep), 0, 255),
      alpha === 255 ? 255 : Math.round(alpha * keep),
    );
  }

  if (style.kind === 'solid' && alpha === 255) {
    // One 32-bit write per pixel. The packed value comes from the bytes, so byte order does not matter.
    const pixels = new Uint32Array(data.buffer, data.byteOffset, width * height);
    const packed = new Uint8ClampedArray([color.r, color.g, color.b, 255]);
    const value = new Uint32Array(packed.buffer)[0] ?? 0;
    for (let py = bounds.y; py < bounds.y + bounds.height; py++) {
      const row = py * width;
      for (let p = row + bounds.x; p < row + bounds.x + bounds.width; p++) {
        if (stamps[p] === inStamp) pixels[p] = value;
      }
    }
  } else {
    for (let py = bounds.y; py < bounds.y + bounds.height; py++) {
      const row = py * width;
      for (let px = bounds.x; px < bounds.x + bounds.width; px++) {
        const p = row + px;
        if (stamps[p] !== inStamp) continue;
        shade(px, py, fill);
        blendPixel(data, p * 4, fill[0] ?? 0, fill[1] ?? 0, fill[2] ?? 0, alpha);
      }
    }
  }
  for (let k = 0; k < edges.length; k += 5) {
    const p = edges[k] ?? 0;
    blendPixel(data, p * 4, edges[k + 1] ?? 0, edges[k + 2] ?? 0, edges[k + 3] ?? 0, edges[k + 4] ?? 0);
  }
  if (wall === undefined && style.kind !== 'solid' && alpha === 255) {
    const inside = new Uint8Array(bounds.width * bounds.height);
    for (let row = 0; row < bounds.height; row++) {
      const start = (bounds.y + row) * width + bounds.x;
      for (let column = 0; column < bounds.width; column++) {
        if (stamps[start + column] === inStamp) inside[row * bounds.width + column] = 1;
      }
    }
    remember(doc, { bounds, inside, shade });
  }
  return area;
}

import { blendPixel, WHITE, type Color } from './color.ts';
import { cloneSurface, createSurface, type Surface } from './surface.ts';

/** The studio's canvas size. The engine takes any size, so tests use smaller documents. */
export const DOCUMENT_WIDTH = 1600;
export const DOCUMENT_HEIGHT = 1000;

/** The paper color. A new document starts with it and the eraser paints it. */
export const PAPER: Color = WHITE;

/**
 * A picture: an opaque paint layer and an optional line-art mask.
 *
 * The mask holds the lines of a coloring page. It sits above the paint, the fill tool treats
 * its solid pixels as walls, and no tool paints on it. Only history steps replace it, so a
 * mask surface is never changed in place and a history step can keep a reference to it.
 */
export interface PaintDocument {
  readonly width: number;
  readonly height: number;
  readonly paint: Surface;
  mask: Surface | null;
}

/** Mask pixels at least this opaque are walls for the fill tool. */
export const MASK_WALL_ALPHA = 128;

export function createDocument(width = DOCUMENT_WIDTH, height = DOCUMENT_HEIGHT): PaintDocument {
  return { width, height, paint: createSurface(width, height, PAPER), mask: null };
}

const PACKED_PAPER = new Uint32Array(new Uint8ClampedArray([PAPER.r, PAPER.g, PAPER.b, PAPER.a]).buffer)[0] ?? 0;

/** Whether every pixel of the paint is bare paper. */
export function isBlankPaint(paint: Surface): boolean {
  const pixels = new Uint32Array(paint.data.buffer, paint.data.byteOffset, paint.width * paint.height);
  for (let i = 0; i < pixels.length; i++) {
    if (pixels[i] !== PACKED_PAPER) return false;
  }
  return true;
}

/** The color a person sees at a point of the picture: the paint, with any line over it. */
export function colorAt(doc: PaintDocument, x: number, y: number): Color {
  const column = Math.min(doc.width - 1, Math.max(0, Math.floor(x)));
  const row = Math.min(doc.height - 1, Math.max(0, Math.floor(y)));
  const i = (row * doc.width + column) * 4;
  const seen = doc.paint.data.slice(i, i + 4);
  const line = doc.mask?.data;
  if (line !== undefined) {
    blendPixel(seen, 0, line[i] ?? 0, line[i + 1] ?? 0, line[i + 2] ?? 0, line[i + 3] ?? 0);
  }
  return { r: seen[0] ?? 0, g: seen[1] ?? 0, b: seen[2] ?? 0, a: 255 };
}

/** The picture as a person sees it: the paint with the mask drawn over it. For saving and thumbnails. */
export function flattenDocument(doc: PaintDocument): Surface {
  const result = cloneSurface(doc.paint);
  const mask = doc.mask;
  if (mask === null) return result;
  const source = mask.data;
  const target = result.data;
  for (let i = 0; i < source.length; i += 4) {
    blendPixel(target, i, source[i] ?? 0, source[i + 1] ?? 0, source[i + 2] ?? 0, source[i + 3] ?? 0);
  }
  return result;
}

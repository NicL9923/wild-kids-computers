import { PAPER, type PaintDocument } from '../../document.ts';
import type { Rect } from '../../rect.ts';

/**
 * The bucket's memory of the shapes it poured a fade or a pattern into on blank paper.
 *
 * A patterned shape is two colors, so a plain flood from one press would take a single stripe.
 * The bucket remembers which pixels it poured and what color each one got. A later press on the
 * pattern takes back the whole shape: the remembered pixels that still look as they were poured.
 *
 * Nothing here follows undo, erasing, or painting on top. A memory is believed only while the
 * pixels around the press still show it.
 */

/** Writes the color a fill gives pixel (x, y) into out[0..2]. */
export type Shader = (x: number, y: number, out: Int32Array) => void;

export interface Poured {
  readonly bounds: Rect;
  /** One byte per pixel of the bounds, 1 where the fill poured. */
  readonly inside: Uint8Array;
  readonly shade: Shader;
}

/** The newest few shapes. Older ones are forgotten, and fill like any painted area. */
const REMEMBERED = 16;
/** How far around the press to look, in pixels: wider than the widest pattern repeats. */
const LOOK = 12;

const memories = new WeakMap<PaintDocument, Poured[]>();

export function remember(doc: PaintDocument, poured: Poured): void {
  const list = memories.get(doc) ?? [];
  list.unshift(poured);
  list.length = Math.min(list.length, REMEMBERED);
  memories.set(doc, list);
}

/** Whether pixel (x, y) belongs to the shape and still has the color it was poured with. */
export function stillPoured(doc: PaintDocument, poured: Poured, x: number, y: number, scratch: Int32Array): boolean {
  const { bounds } = poured;
  const column = x - bounds.x;
  const row = y - bounds.y;
  if (column < 0 || row < 0 || column >= bounds.width || row >= bounds.height) return false;
  if (poured.inside[row * bounds.width + column] !== 1) return false;
  poured.shade(x, y, scratch);
  const i = (y * doc.width + x) * 4;
  const data = doc.paint.data;
  return data[i] === scratch[0] && data[i + 1] === scratch[1] && data[i + 2] === scratch[2];
}

/**
 * Most of the pixels near the press that were poured with something other than the paper color
 * must still show it. Undone or erased patterns leave only their paper-colored parts matching,
 * and those alone must not bring the shape back.
 */
function stillShows(doc: PaintDocument, poured: Poured, x: number, y: number): boolean {
  const { bounds, inside, shade } = poured;
  const scratch = new Int32Array(3);
  let colored = 0;
  let kept = 0;
  const top = Math.max(bounds.y, y - LOOK);
  const bottom = Math.min(bounds.y + bounds.height - 1, y + LOOK);
  const left = Math.max(bounds.x, x - LOOK);
  const right = Math.min(bounds.x + bounds.width - 1, x + LOOK);
  for (let py = top; py <= bottom; py++) {
    for (let px = left; px <= right; px++) {
      if (inside[(py - bounds.y) * bounds.width + (px - bounds.x)] !== 1) continue;
      shade(px, py, scratch);
      if (scratch[0] === PAPER.r && scratch[1] === PAPER.g && scratch[2] === PAPER.b) continue;
      colored += 1;
      if (stillPoured(doc, poured, px, py, scratch)) kept += 1;
    }
  }
  return kept * 2 >= colored;
}

/** The newest remembered shape that the pixel at (x, y) still shows, if any. */
export function pouredAt(doc: PaintDocument, x: number, y: number): Poured | undefined {
  const scratch = new Int32Array(3);
  return memories.get(doc)?.find((poured) => stillPoured(doc, poured, x, y, scratch) && stillShows(doc, poured, x, y));
}

import { describe, expect, it } from 'vitest';
import { colorAt } from './document.ts';
import { mirrored } from './mirror.ts';
import { startStroke } from './session.ts';
import calligraphy from './tips/calligraphy.ts';
import round from './tips/round.ts';
import { BLUE, drawStroke, loadFixture, newPicture, ORANGE, testSettings } from './testing/golden.ts';
import brush from './tools/brush/index.ts';
import eraser from './tools/eraser/index.ts';
import type { Surface } from './surface.ts';

/** The largest difference between any pixel and the one across the middle from it. */
function lopsided({ width, height, data }: Surface): number {
  let most = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const here = data[(y * width + x) * 4] ?? 0;
      most = Math.max(most, Math.abs(here - (data[(y * width + (width - 1 - x)) * 4] ?? 0)));
    }
  }
  return most;
}

const path = [
  { x: 20, y: 30 },
  { x: 71.5, y: 90 },
  { x: 40, y: 104 },
];
const inkAt = (data: Uint8ClampedArray, x: number, y: number): number => 255 - (data[(y * 200 + x) * 4] ?? 0);

describe('mirror drawing', () => {
  it.each([round, calligraphy])('paints the $id stroke on both halves at once', (tip) => {
    const { doc, history } = newPicture();
    drawStroke(history, mirrored(brush), testSettings({ tip, size: 14 }), path);
    expect(inkAt(doc.paint.data, 20, 30)).toBeGreaterThan(0);
    expect(inkAt(doc.paint.data, 179, 30)).toBeGreaterThan(0);
    expect(lopsided(doc.paint)).toBeLessThanOrEqual(1);
  });

  it('is one undo step, so undo takes both halves back', () => {
    const { doc, history } = newPicture();
    const blank = doc.paint.data.slice();
    drawStroke(history, mirrored(brush), testSettings(), path);
    expect(history.undoSteps).toBe(1);
    history.undo();
    expect(doc.paint.data).toEqual(blank);
  });

  it('takes both halves back on cancel', () => {
    const { doc, history } = newPicture();
    const blank = doc.paint.data.slice();
    const stroke = startStroke(history, mirrored(brush), testSettings());
    stroke.begin({ x: 20, y: 30 });
    stroke.move({ x: 90, y: 60 });
    stroke.cancel();
    expect(doc.paint.data).toEqual(blank);
  });

  it('erases both halves too', () => {
    const { doc, history } = newPicture();
    drawStroke(history, mirrored(brush), testSettings({ size: 14 }), path);
    drawStroke(history, mirrored(eraser), testSettings({ size: 40 }), path);
    expect(inkAt(doc.paint.data, 20, 30)).toBe(0);
    expect(inkAt(doc.paint.data, 179, 30)).toBe(0);
  });
});

describe('the color at a point', () => {
  it('is what a person sees there: the paint, or the line drawn over it', () => {
    const { doc, history } = newPicture();
    drawStroke(history, brush, testSettings({ color: ORANGE, size: 30 }), [{ x: 40, y: 40 }]);
    expect(colorAt(doc, 40.7, 40.2)).toEqual(ORANGE);
    expect(colorAt(doc, 150, 100)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
    history.replaceDocument(doc.paint, loadFixture('coloring-page'));
    drawStroke(history, brush, testSettings({ color: BLUE, size: 30 }), [{ x: 112, y: 80 }]);
    expect(colorAt(doc, 112, 80)).not.toEqual(BLUE);
  });

  it('takes the nearest pixel for a point off the picture', () => {
    const { doc } = newPicture();
    expect(colorAt(doc, -5, 999)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
  });
});

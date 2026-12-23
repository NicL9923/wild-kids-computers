import { describe, expect, it } from 'vitest';
import { MAX_ZOOM, WHOLE, centerOn, clampView, zoomAt, zoomStep } from './viewZoom.ts';

const size = { width: 800, height: 500 };

describe('zooming the paper', () => {
  it('keeps the point under the anchor where it is', () => {
    const view = zoomAt(WHOLE, 2, { x: 200, y: 100 }, { x: 200, y: 100 }, size);
    expect(view).toEqual({ scale: 2, x: -200, y: -100 });
    // The same picture point, (200, 100) at full view, still lands on (200, 100).
    expect([200 * view.scale + view.x, 100 * view.scale + view.y]).toEqual([200, 100]);
  });

  it('never shows anything beside the paper, or zooms past the limits', () => {
    expect(clampView({ scale: 2, x: 500, y: -9000 }, size)).toEqual({ scale: 2, x: 0, y: -500 });
    expect(clampView({ scale: 40, x: 0, y: 0 }, size).scale).toBe(MAX_ZOOM);
    expect(zoomAt({ scale: 2, x: -400, y: -250 }, 0.2, { x: 1, y: 1 }, { x: 1, y: 1 }, size)).toEqual(WHOLE);
  });

  it('steps in and out, and stops at both ends', () => {
    expect(zoomStep(1, 1)).toBe(1.5);
    expect(zoomStep(1.7, 1)).toBe(2);
    expect(zoomStep(1.7, -1)).toBe(1.5);
    expect(zoomStep(4, 1)).toBe(4);
    expect(zoomStep(1, -1)).toBe(1);
  });

  it('brings a chosen spot to the middle, as far as the paper allows', () => {
    const zoomed = { scale: 2, x: -400, y: -250 };
    expect(centerOn(zoomed, { x: 500, y: 300 }, size)).toEqual({ scale: 2, x: -500, y: -300 });
    expect(centerOn(zoomed, { x: 0, y: 0 }, size)).toEqual({ scale: 2, x: 0, y: 0 });
  });
});

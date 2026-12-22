import { describe, expect, it } from 'vitest';
import { fitViewport, fitZoomFactor, MIN_LAYOUT, TOUCH_TARGET_POINTS, touchTargetFloor } from './layoutFit.ts';

describe('fitZoomFactor', () => {
  it.each([
    ['the smallest supported window', 1024, 640, 1],
    ['a large window', 1920, 1080, 1],
    ['a tile one pixel too narrow', 1023, 900, 1023 / 1024],
    ['a tile one pixel too short', 1600, 639, 639 / 640],
    ['half of a 1080p screen', 960, 1080, 960 / 1024],
    ['a short wide tile', 1900, 520, 520 / 640],
    ['a small window, limited by its width', 640, 480, 640 / 1024],
  ])('gives %s (%i by %i) the factor %d', (_label, width, height, factor) => {
    expect(fitZoomFactor({ width, height })).toBeCloseTo(factor, 10);
  });

  it.each([
    [0, 600],
    [800, 0],
    [Number.NaN, 600],
  ])('leaves the zoom at 1 for a window with no area (%d by %d)', (width, height) => {
    expect(fitZoomFactor({ width, height })).toBe(1);
  });
});

describe('fitViewport', () => {
  it.each([
    ['iPad landscape', 1180, 820],
    ['iPad portrait', 820, 1180],
    ['iPad half split', 590, 820],
    ['iPad narrow split', 375, 820],
    ['iPhone landscape inside its safe area', 750, 381],
    ['the smallest iPhone', 667, 375],
  ])('lays %s out no smaller than the minimum (%i by %i)', (_label, width, height) => {
    const fit = fitViewport({ width, height });
    expect(fit.width).toBeGreaterThanOrEqual(MIN_LAYOUT.width);
    // The browser derives the height from the width: the page keeps the view's shape.
    expect((height * fit.width) / width).toBeGreaterThanOrEqual(MIN_LAYOUT.height);
    // And no more is shrunk than needed: one of the two sides sits at the minimum.
    const slack = Math.min(fit.width / MIN_LAYOUT.width, (height * fit.width) / width / MIN_LAYOUT.height);
    expect(fit.scale === 1 || slack < 1.002).toBe(true);
    expect(fit.scale).toBeCloseTo(width / fit.width, 10);
  });

  it('leaves a view at or above the minimum at its own size', () => {
    expect(fitViewport({ width: 1366, height: 1024 })).toEqual({ width: 1366, scale: 1 });
  });
});

describe('touchTargetFloor', () => {
  it('is the platform touch size in points once the page is shrunk', () => {
    expect(touchTargetFloor(1) * 1).toBe(TOUCH_TARGET_POINTS);
    for (const scale of [0.8, 0.595, 0.553]) {
      const floor = touchTargetFloor(scale);
      expect(floor * scale).toBeGreaterThanOrEqual(TOUCH_TARGET_POINTS - 0.001);
      expect((floor - 1) * scale).toBeLessThan(TOUCH_TARGET_POINTS);
    }
  });
});

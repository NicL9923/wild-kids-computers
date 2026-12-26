import { describe, expect, it } from 'vitest';
import { PAINT_GUIDES } from './catalog/schema.ts';
import { buildPaintGuide } from './paintGuides.ts';

describe('buildPaintGuide', () => {
  it.each(PAINT_GUIDES)('produces valid canvas lines for %s', (guide) => {
    const picture = buildPaintGuide(guide);
    expect(picture.kind).toBe('lines');
    expect(picture.width).toBe(1600);
    expect(picture.height).toBe(1000);
    for (const line of picture.lines) {
      expect(line.width).toBeGreaterThan(0);
      expect(line.from.x).toBeGreaterThanOrEqual(0);
      expect(line.from.x).toBeLessThanOrEqual(picture.width);
      expect(line.from.y).toBeGreaterThanOrEqual(0);
      expect(line.from.y).toBeLessThanOrEqual(picture.height);
      expect(line.to.x).toBeGreaterThanOrEqual(0);
      expect(line.to.x).toBeLessThanOrEqual(picture.width);
      expect(line.to.y).toBeGreaterThanOrEqual(0);
      expect(line.to.y).toBeLessThanOrEqual(picture.height);
      expect(line.color.a).toBe(255);
    }
  });

  it('uses empty lines for blank paper and structured lines for guides', () => {
    expect(buildPaintGuide('blank').lines).toHaveLength(0);
    expect(buildPaintGuide('storyboard').lines).toHaveLength(15);
    expect(buildPaintGuide('columns').lines).toHaveLength(7);
    expect(buildPaintGuide('grid').lines).toHaveLength(12);
  });
});

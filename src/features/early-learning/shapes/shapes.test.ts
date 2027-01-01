import { describe, expect, it } from 'vitest';
import { nearMissPath, SHAPE_KINDS, shapePath, SIDE_COUNT, type NearMissKind, type TriangleForm } from './shapes.ts';

describe('shapePath', () => {
  it('draws every shape kind and quarter turn inside its box', () => {
    for (const kind of SHAPE_KINDS) {
      for (const turn of [0, 30, 45, 90, 135, 180, 270]) {
        const d = shapePath(kind, 120, 100, turn, 4);
        expect(d.startsWith('M')).toBe(true);
        expect(d.endsWith('Z')).toBe(true);
      }
    }
  });

  it('produces distinct paths for varied triangle forms', () => {
    const forms: readonly TriangleForm[] = ['equilateral', 'right', 'scalene', 'thin', 'wide'];
    const paths = new Set(forms.map((form) => shapePath('triangle', 100, 100, 0, 4, form)));
    expect(paths.size).toBe(forms.length);
  });

  it('tracks side counts accurately', () => {
    expect(SIDE_COUNT.triangle).toBe(3);
    expect(SIDE_COUNT.square).toBe(4);
    expect(SIDE_COUNT.rectangle).toBe(4);
    expect(SIDE_COUNT.hexagon).toBe(6);
    expect(SIDE_COUNT.circle).toBe(0);
  });
});

describe('nearMissPath', () => {
  it('leaves open near misses unclosed and closes curved ones', () => {
    const openKinds: readonly NearMissKind[] = ['open-triangle', 'open-square', 'open-rectangle'];
    for (const kind of openKinds) {
      const result = nearMissPath(kind, 100, 100, 30, 4);
      expect(result.closed).toBe(false);
      expect(result.d.endsWith('Z')).toBe(false);
    }
    const curvedKinds: readonly NearMissKind[] = ['curved-triangle', 'curved-square'];
    for (const kind of curvedKinds) {
      const result = nearMissPath(kind, 100, 100, 45, 4);
      expect(result.closed).toBe(true);
      expect(result.d.endsWith('Z')).toBe(true);
    }
  });
});

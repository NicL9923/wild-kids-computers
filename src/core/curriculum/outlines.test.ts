import { expect, it } from 'vitest';
import { modules } from './catalog/index.ts';
import { outlines } from './outlines.ts';

it.each(modules)('offers fillable closed shapes for $id', ({ id }) => {
  const shapes = outlines[id] ?? [];
  expect(shapes.length).toBeGreaterThanOrEqual(3);
  expect(shapes.length).toBeLessThanOrEqual(32);
  for (const shape of shapes) expect(shape).toMatch(/^M.+Z$/);
});

import { describe, expect, it } from 'vitest';
import { fitGrid } from './fitGrid.ts';

const min = { width: 160, height: 150 };
const sizes = [
  { width: 1318, height: 620 },
  { width: 977, height: 1300 },
  { width: 976, height: 480 },
];

describe('fitting tiles into the space there is', () => {
  it.each(sizes)('never asks for tiles smaller than the minimum at $width by $height', (box) => {
    for (const count of [1, 3, 8, 18]) {
      const { columns, rows, perPage } = fitGrid(count, box, min, 24, 100);
      expect(columns * min.width + (columns - 1) * 24).toBeLessThanOrEqual(box.width);
      const room = perPage < count ? box.height - 100 : box.height;
      expect(rows * min.height + (rows - 1) * 24).toBeLessThanOrEqual(room);
      expect(perPage).toBeGreaterThanOrEqual(Math.min(count, columns * rows));
    }
  });

  it('shows everything on one page when it fits, with as few empty places as it can', () => {
    expect(fitGrid(18, { width: 1318, height: 620 }, min, 24, 100)).toEqual({ columns: 6, rows: 3, perPage: 18 });
    expect(fitGrid(3, { width: 1318, height: 620 }, min, 24, 100)).toEqual({ columns: 3, rows: 1, perPage: 3 });
    expect(fitGrid(8, { width: 977, height: 1300 }, min, 24, 100)).toEqual({ columns: 2, rows: 4, perPage: 8 });
  });

  it('pages, leaving room for the page arrows, when it does not', () => {
    expect(fitGrid(18, { width: 976, height: 480 }, min, 24, 100)).toEqual({ columns: 5, rows: 2, perPage: 10 });
  });

  it('shows everything when the space has not been measured', () => {
    expect(fitGrid(18, { width: 0, height: 0 }, min, 24, 100)).toEqual({ columns: 1, rows: 18, perPage: 18 });
  });
});

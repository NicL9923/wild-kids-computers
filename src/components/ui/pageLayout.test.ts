import { describe, expect, it } from 'vitest';
import { pageLayout, pageOf } from './pageLayout.ts';

const tile = { width: 200, height: 150 };
const controls = { width: 180, height: 20 };
const layout = (width: number, height: number, count: number) =>
  pageLayout({ width, height }, tile, 20, count, controls);

describe('pageLayout', () => {
  it('shows one page, with no room kept for arrows, when everything fits', () => {
    // Three columns and two rows exactly: 3 * 200 + 2 * 20 by 2 * 150 + 20.
    expect(layout(640, 320, 6)).toEqual({ columns: 3, rows: 2, perPage: 6, pages: 1 });
  });

  it('keeps room for the arrows and the page marks as soon as one tile is over', () => {
    expect(layout(640, 320, 7)).toEqual({ columns: 2, rows: 1, perPage: 2, pages: 4 });
    expect(layout(860, 340, 30)).toEqual({ columns: 3, rows: 2, perPage: 6, pages: 5 });
  });

  it('always puts at least one tile on a page', () => {
    expect(layout(150, 100, 3)).toEqual({ columns: 1, rows: 1, perPage: 1, pages: 3 });
  });

  it.each([
    ['the window', { width: 0, height: 0 }, tile],
    ['the tiles', { width: 640, height: 320 }, { width: 0, height: 0 }],
  ])('shows everything on one page until %s can be measured', (_what, box, item) => {
    expect(pageLayout(box, item, 20, 9, controls)).toEqual({ columns: 9, rows: 1, perPage: 9, pages: 1 });
  });
});

describe('pageOf', () => {
  it('finds the page that holds an item, and the first page for one that is gone', () => {
    const keys = ['a', 'b', 'c', 'd', 'e'];
    expect(keys.map((key) => pageOf(keys, key, 2))).toEqual([0, 0, 1, 1, 2]);
    expect(pageOf(keys, 'z', 2)).toBe(0);
    expect(pageOf(keys, null, 2)).toBe(0);
  });
});

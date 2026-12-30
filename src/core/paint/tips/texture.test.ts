import { describe, expect, it } from 'vitest';
import { rgba } from '../color.ts';
import brush from '../tools/brush/index.ts';
import eraser from '../tools/eraser/index.ts';
import { drawStroke, newPicture, testSettings } from '../testing/golden.ts';
import calligraphy from './calligraphy.ts';
import chalk from './chalk.ts';
import crayon from './crayon.ts';
import round from './round.ts';
import soft from './soft.ts';

const BLACK = rgba(0, 0, 0);
/** A pixel this light still reads as bare paper. */
const BARE = 215;

const there = { x: 30, y: 60 };
const back = { x: 170, y: 60 };
/** Rows well inside a 40 px stroke along y = 60, away from its ragged edge and round ends. */
const core = (data: Uint8ClampedArray, width: number): number[][] =>
  Array.from({ length: 20 }, (_, row) =>
    Array.from({ length: 100 }, (__, column) => data[((50 + row) * width + 50 + column) * 4] ?? 0),
  );
const bareShare = (rows: number[][]): number => rows.flat().filter((red) => red >= BARE).length / rows.flat().length;

describe.each([crayon, chalk])('$id on paper', (tip) => {
  const settings = testSettings({ tip, size: 40, color: BLACK });

  it('leaves the grain of the paper showing after one pass, in flecks wider than a pixel', () => {
    const { doc, history } = newPicture();
    drawStroke(history, brush, settings, [there, back]);
    const rows = core(doc.paint.data, doc.width);
    const bare = bareShare(rows);
    expect(bare).toBeGreaterThan(0.04);
    expect(bare).toBeLessThan(0.5);
    // Next to a bare pixel there is mostly another bare pixel. Loose specks would match the share.
    let pairs = 0;
    let starts = 0;
    for (const row of rows) {
      row.slice(0, -1).forEach((red, x) => {
        if (red < BARE) return;
        starts += 1;
        if ((row[x + 1] ?? 0) >= BARE) pairs += 1;
      });
    }
    expect(pairs / starts).toBeGreaterThan(0.6);
  });

  it('covers the paper when the child rubs back and forth without lifting', () => {
    const { doc, history } = newPicture();
    drawStroke(history, brush, settings, [there, back, there, back, there, back, there, back, there, back]);
    expect(bareShare(core(doc.paint.data, doc.width))).toBeLessThan(0.02);
  });

  it('covers the paper when the child goes over it again and again', () => {
    const { doc, history } = newPicture();
    for (let pass = 0; pass < 8; pass++) drawStroke(history, brush, settings, [there, back]);
    expect(bareShare(core(doc.paint.data, doc.width))).toBeLessThan(0.02);
  });

  it('leaves a mark from a single tap', () => {
    const { doc, history } = newPicture();
    drawStroke(history, brush, settings, [{ x: 100, y: 60 }]);
    const rows = Array.from({ length: 20 }, (_, row) =>
      Array.from({ length: 20 }, (__, column) => doc.paint.data[((50 + row) * doc.width + 90 + column) * 4] ?? 0),
    );
    expect(bareShare(rows)).toBeLessThan(0.5);
  });
});

describe('the ribbon pen', () => {
  it('has straight edges at the biggest size when it moves across its flat nib', () => {
    const { doc, history } = newPicture(400, 400);
    const size = 120;
    drawStroke(history, brush, testSettings({ tip: calligraphy, size, color: BLACK }), [
      { x: 120, y: 280 },
      { x: 280, y: 120 },
    ]);
    // The nib's long side lies down and to the right. Walk the line just inside each long edge.
    const half = Math.SQRT1_2;
    for (const side of [-1, 1]) {
      const offset = side * (size / 2 - 2) * half;
      const reds = Array.from({ length: 180 }, (_, step) => {
        const x = Math.floor(130 + offset + step * half);
        const y = Math.floor(270 + offset - step * half);
        return doc.paint.data[(y * doc.width + x) * 4] ?? 255;
      });
      expect(Math.max(...reds)).toBeLessThan(40);
    }
  });
});

const across = (pressure: number | undefined) => [
  { x: 30, y: 60, ...(pressure !== undefined ? { pressure } : {}) },
  { x: 170, y: 60, ...(pressure !== undefined ? { pressure } : {}) },
];

/** How much ink lands on the paper in all. */
const ink = (tip: typeof round, pressure: number | undefined, painter = brush): number => {
  const { doc, history } = newPicture();
  if (painter === eraser) drawStroke(history, brush, testSettings({ size: 80, color: BLACK }), across(undefined));
  drawStroke(history, painter, testSettings({ tip, size: 40, color: BLACK }), across(pressure));
  let total = 0;
  for (let p = 0; p < doc.width * doc.height; p++) total += 255 - (doc.paint.data[p * 4] ?? 0);
  return total / 255;
};

describe('pressing harder with a pen', () => {
  it.each([round, soft, calligraphy])('widens the $id line', (tip) => {
    expect(ink(tip, 0.1)).toBeLessThan(ink(tip, 0.5) * 0.9);
    expect(ink(tip, 0.5)).toBeLessThan(ink(tip, 1) * 0.95);
  });

  it.each([crayon, chalk])('lays down more $id', (tip) => {
    expect(ink(tip, 0.1)).toBeLessThan(ink(tip, 1) * 0.7);
  });

  it.each([round, soft, calligraphy, crayon, chalk])('counts a mouse or finger as full pressure with $id', (tip) => {
    expect(ink(tip, undefined)).toBe(ink(tip, 1));
  });

  it('leaves the eraser its full size', () => {
    expect(ink(round, 0.1, eraser)).toBe(ink(round, 1, eraser));
  });
});

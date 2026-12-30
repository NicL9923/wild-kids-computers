import { describe, expect, it } from 'vitest';
import { rgba } from '../../color.ts';
import { flattenDocument } from '../../document.ts';
import { createSurface } from '../../surface.ts';
import chalk from '../../tips/chalk.ts';
import crayon from '../../tips/crayon.ts';
import marker from '../../tips/marker.ts';
import soft from '../../tips/soft.ts';
import spray from '../../tips/spray.ts';
import type { FillStyle } from '../../types.ts';
import { cos, sin, TAU } from '../../math.ts';
import { startStroke } from '../../session.ts';
import { BLUE, drawStroke, expectGolden, loadFixture, newPicture, ORANGE, testSettings } from '../../testing/golden.ts';
import line from '../line/index.ts';
import brush from '../brush/index.ts';
import { FILL_TOLERANCE } from './floodFill.ts';
import fill from './index.ts';

const at = (x: number, y: number) => [{ x, y }];

function pixel(data: Uint8ClampedArray, width: number, x: number, y: number): number[] {
  const i = (y * width + x) * 4;
  return [...data.subarray(i, i + 4)];
}

describe('fill tool', () => {
  it('fills the areas of a coloring page with solid, gradient, and pattern fills inside the lines', () => {
    const { doc, history } = newPicture();
    history.replaceDocument(doc.paint, loadFixture('coloring-page'));
    drawStroke(history, fill, testSettings({ color: ORANGE }), at(52, 62));
    drawStroke(
      history,
      fill,
      testSettings({
        color: rgba(250, 220, 60),
        fill: { kind: 'gradient', to: rgba(230, 70, 40), direction: 'vertical' },
      }),
      at(140, 80),
    );
    drawStroke(
      history,
      fill,
      testSettings({ color: BLUE, fill: { kind: 'pattern', pattern: 'dots', background: rgba(200, 230, 255) } }),
      at(5, 5),
    );
    drawStroke(
      history,
      fill,
      testSettings({
        color: rgba(70, 170, 90),
        fill: { kind: 'gradient', to: rgba(255, 255, 255), direction: 'radial' },
      }),
      at(185, 115),
    );
    expect(doc.mask).not.toBeNull();
    expectGolden('tool-fill-coloring-page', flattenDocument(doc));
  });

  it('fills up to a painted edge without a pale fringe, with stripes and checks', () => {
    const { doc, history } = newPicture();
    const ring = Array.from({ length: 33 }, (_, i) => {
      const t = (i / 32) * TAU;
      return { x: 60 + 40 * cos(t), y: 62 + 40 * sin(t) };
    });
    drawStroke(history, brush, testSettings({ size: 5 }), ring);
    drawStroke(
      history,
      fill,
      testSettings({ color: ORANGE, fill: { kind: 'pattern', pattern: 'stripes', background: rgba(255, 240, 200) } }),
      at(60, 62),
    );
    drawStroke(
      history,
      fill,
      testSettings({
        color: rgba(120, 80, 200),
        fill: { kind: 'pattern', pattern: 'checks', background: rgba(235, 225, 255) },
      }),
      at(150, 20),
    );
    expectGolden('tool-fill-painted-edge', doc.paint);
  });

  it('fills the zigzag pattern', () => {
    const { doc, history } = newPicture();
    drawStroke(
      history,
      fill,
      testSettings({ fill: { kind: 'pattern', pattern: 'zigzag', background: rgba(255, 255, 255) } }),
      at(5, 5),
    );
    expectGolden('tool-fill-zigzag', doc.paint);
  });

  it('stops at a thin painted line, even a diagonal one', () => {
    const { doc, history } = newPicture();
    drawStroke(history, line, testSettings({ size: 1.5, color: rgba(0, 0, 0) }), [
      { x: 20, y: 0 },
      { x: 180, y: 125 },
    ]);
    drawStroke(history, fill, testSettings({ color: ORANGE }), at(150, 20));
    // Above the line is orange. Below it is still paper.
    expect(pixel(doc.paint.data, doc.width, 150, 20)).toEqual([ORANGE.r, ORANGE.g, ORANGE.b, 255]);
    expect(pixel(doc.paint.data, doc.width, 40, 100)).toEqual([255, 255, 255, 255]);
  });

  it('fills pixels within the tolerance of the clicked color and stops beyond it', () => {
    const { doc, history } = newPicture();
    // Two gray patches: one just inside the tolerance from white, one just outside.
    const near = 255 - Math.floor(FILL_TOLERANCE / 3);
    const far = 255 - Math.floor(FILL_TOLERANCE / 3) - 1;
    for (const [x0, gray] of [
      [20, near],
      [120, far],
    ] as const) {
      for (let y = 40; y < 80; y++) {
        for (let x = x0; x < x0 + 40; x++) doc.paint.data.set([gray, gray, gray, 255], (y * doc.width + x) * 4);
      }
    }
    drawStroke(history, fill, testSettings({ color: ORANGE }), at(5, 5));
    expect(pixel(doc.paint.data, doc.width, 40, 60)).toEqual([ORANGE.r, ORANGE.g, ORANGE.b, 255]);
    expect(pixel(doc.paint.data, doc.width, 140, 60)).toEqual([far, far, far, 255]);
  });

  it('changes nothing and adds no undo step for a solid fill in the color already there', () => {
    const { doc, history } = newPicture();
    drawStroke(history, fill, testSettings({ color: ORANGE }), at(10, 10));
    const filled = doc.paint.data.slice();
    const stroke = startStroke(history, fill, testSettings({ color: ORANGE }));
    expect(stroke.begin({ x: 100, y: 100 }).width).toBe(0);
    stroke.end();
    expect(doc.paint.data).toEqual(filled);
    expect(history.undoSteps).toBe(1);
  });

  it('changes nothing when the click lands off the canvas', () => {
    const { doc, history } = newPicture();
    const before = doc.paint.data.slice();
    drawStroke(history, fill, testSettings({ color: ORANGE }), at(-3, 40));
    expect(doc.paint.data).toEqual(before);
    expect(history.undoSteps).toBe(0);
  });

  it('puts the pixels back on cancel', () => {
    const { doc, history } = newPicture();
    const before = doc.paint.data.slice();
    const stroke = startStroke(history, fill, testSettings({ color: ORANGE }));
    stroke.begin({ x: 10, y: 10 });
    stroke.cancel();
    expect(doc.paint.data).toEqual(before);
    expect(history.canUndo).toBe(false);
  });
});

const PURPLE = rgba(120, 80, 200);
const CREAM = rgba(255, 240, 200);
const PAPER_WHITE = rgba(255, 255, 255);

const STYLES: readonly (readonly [string, FillStyle])[] = [
  ['solid', { kind: 'solid' }],
  ['up-and-down fade', { kind: 'gradient', to: CREAM, direction: 'vertical' }],
  ['glow', { kind: 'gradient', to: PAPER_WHITE, direction: 'radial' }],
  ['stripes', { kind: 'pattern', pattern: 'stripes', background: PAPER_WHITE }],
  ['checks', { kind: 'pattern', pattern: 'checks', background: CREAM }],
  ['dots', { kind: 'pattern', pattern: 'dots', background: PAPER_WHITE }],
  ['zigzag', { kind: 'pattern', pattern: 'zigzag', background: CREAM }],
];

/** The pixels a solid fill from `point` colors, found on a copy that has only the lines. */
function regionOf(
  point: { x: number; y: number },
  prepare: (picture: ReturnType<typeof newPicture>) => void,
): number[] {
  const clean = newPicture();
  prepare(clean);
  const probe = rgba(1, 2, 3);
  drawStroke(clean.history, fill, testSettings({ color: probe }), [point]);
  const { data } = clean.doc.paint;
  const found: number[] = [];
  for (let p = 0; p < clean.doc.width * clean.doc.height; p++) {
    if (data[p * 4] === probe.r && data[p * 4 + 1] === probe.g && data[p * 4 + 2] === probe.b) found.push(p);
  }
  return found;
}

const colorsAt = (data: Uint8ClampedArray, region: readonly number[]): Set<string> =>
  new Set(region.map((p) => data.subarray(p * 4, p * 4 + 3).join(',')));

const coloringPage = (picture: ReturnType<typeof newPicture>): void => {
  picture.history.replaceDocument(picture.doc.paint, loadFixture('coloring-page'));
};

describe('filling a shape on a coloring page again', () => {
  const inside = { x: 52, y: 62 };
  const region = regionOf(inside, coloringPage);

  it.each([crayon, chalk, spray, soft, marker])('colors all of it over $id painting', (tip) => {
    const picture = newPicture();
    coloringPage(picture);
    drawStroke(picture.history, brush, testSettings({ tip, size: 14, color: PURPLE }), [
      { x: 35, y: 50 },
      { x: 70, y: 75 },
      { x: 40, y: 80 },
    ]);
    drawStroke(picture.history, fill, testSettings({ color: ORANGE }), [inside]);
    expect(region.length).toBeGreaterThan(100);
    expect(colorsAt(picture.doc.paint.data, region)).toEqual(new Set([`${ORANGE.r},${ORANGE.g},${ORANGE.b}`]));
  });

  it.each(STYLES)('colors all of it over a %s fill', (_name, style) => {
    const picture = newPicture();
    coloringPage(picture);
    drawStroke(picture.history, fill, testSettings({ color: PURPLE, fill: style }), [inside]);
    drawStroke(picture.history, fill, testSettings({ color: ORANGE }), [inside]);
    expect(colorsAt(picture.doc.paint.data, region)).toEqual(new Set([`${ORANGE.r},${ORANGE.g},${ORANGE.b}`]));
  });

  it('adds no undo step when the shape already looks that way', () => {
    const picture = newPicture();
    coloringPage(picture);
    drawStroke(picture.history, fill, testSettings({ color: ORANGE }), [inside]);
    drawStroke(picture.history, fill, testSettings({ color: ORANGE }), [{ x: 45, y: 60 }]);
    expect(picture.history.undoSteps).toBe(2);
  });

  it('colors the nearest shape when the press lands on a line', () => {
    const picture = newPicture();
    coloringPage(picture);
    const before = picture.doc.paint.data.slice();
    drawStroke(picture.history, fill, testSettings({ color: ORANGE }), [{ x: 112, y: 80 }]);
    expect(picture.history.undoSteps).toBe(2);
    expect(picture.doc.paint.data).not.toEqual(before);
  });

  it('does nothing when there is no open paper anywhere near the press', () => {
    const picture = newPicture();
    const mask = createSurface(picture.doc.width, picture.doc.height, rgba(0, 0, 0, 0));
    for (let y = 20; y < 100; y++) {
      for (let x = 20; x < 100; x++) mask.data.set([0, 0, 0, 255], (y * mask.width + x) * 4);
    }
    picture.history.replaceDocument(picture.doc.paint, mask);
    const before = picture.doc.paint.data.slice();
    drawStroke(picture.history, fill, testSettings({ color: ORANGE }), [{ x: 60, y: 60 }]);
    expect(picture.doc.paint.data).toEqual(before);
    expect(picture.history.undoSteps).toBe(1);
  });
});

describe('filling a painted shape on blank paper again', () => {
  const corners = [
    { x: 30, y: 20 },
    { x: 110, y: 20 },
    { x: 110, y: 100 },
    { x: 30, y: 100 },
    { x: 30, y: 20 },
  ];
  const inside = { x: 70, y: 60 };
  const boxed = ({ history }: ReturnType<typeof newPicture>): void => {
    drawStroke(history, brush, testSettings({ size: 6, color: rgba(0, 0, 0) }), corners);
  };
  const region = regionOf(inside, boxed);
  const orange = `${ORANGE.r},${ORANGE.g},${ORANGE.b}`;

  it.each(STYLES)('recolors all of a %s fill with one press', (_name, style) => {
    const picture = newPicture();
    boxed(picture);
    drawStroke(picture.history, fill, testSettings({ color: PURPLE, fill: style }), [inside]);
    drawStroke(picture.history, fill, testSettings({ color: ORANGE }), [inside]);
    expect(region.length).toBeGreaterThan(1000);
    expect(colorsAt(picture.doc.paint.data, region)).toEqual(new Set([orange]));
  });

  it('can change one patterned fill to another and back to a plain color', () => {
    const picture = newPicture();
    boxed(picture);
    for (const [, style] of STYLES.slice(3)) {
      drawStroke(picture.history, fill, testSettings({ color: PURPLE, fill: style }), [inside]);
    }
    drawStroke(picture.history, fill, testSettings({ color: ORANGE }), [inside]);
    expect(colorsAt(picture.doc.paint.data, region)).toEqual(new Set([orange]));
  });

  it('refills only the side of a line drawn across the pattern', () => {
    const picture = newPicture();
    boxed(picture);
    const pattern = STYLES[4]?.[1];
    drawStroke(
      picture.history,
      fill,
      testSettings({ color: PURPLE, ...(pattern !== undefined ? { fill: pattern } : {}) }),
      [inside],
    );
    drawStroke(picture.history, brush, testSettings({ size: 6, color: rgba(0, 0, 0) }), [
      { x: 70, y: 20 },
      { x: 70, y: 100 },
    ]);
    drawStroke(picture.history, fill, testSettings({ color: ORANGE }), [{ x: 50, y: 60 }]);
    const left = region.filter((p) => p % picture.doc.width < 66);
    const right = region.filter((p) => p % picture.doc.width > 74);
    expect(colorsAt(picture.doc.paint.data, left)).toEqual(new Set([orange]));
    expect(colorsAt(picture.doc.paint.data, right).size).toBeGreaterThan(1);
  });

  it.each(STYLES.slice(1))('forgets an undone %s fill, and fills the bare paper as usual', (_name, style) => {
    const picture = newPicture();
    boxed(picture);
    drawStroke(picture.history, fill, testSettings({ color: PURPLE, fill: style }), [inside]);
    picture.history.undo();
    // A spot that the pattern left white, or nearly so, must not bring the pattern's shape back.
    for (const x of [44, 52, 61, 70]) {
      drawStroke(picture.history, fill, testSettings({ color: ORANGE }), [{ x, y: 60 }]);
      expect(colorsAt(picture.doc.paint.data, region)).toEqual(new Set([orange]));
      picture.history.undo();
    }
  });
});

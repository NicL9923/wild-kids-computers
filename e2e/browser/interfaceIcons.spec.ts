import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { contrastRatio, MINIMUM_CONTRAST } from '../../src/styles/contrast.ts';

/**
 * Interface icons sit on white buttons and on primary buttons. An icon drawn in the primary color
 * disappears on the second kind, so each icon carries its own contrast, and this renders every one
 * of them on the primary fill to check.
 */
const ICONS = path.resolve('assets/art/interface');
const SIDE = 96;
/** How far the visible picture may fall short of the drawn one, on any side. */
const SLACK = SIDE * 0.07;

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

test('every interface picture stays whole on a primary button', async ({ page }) => {
  const tokens = await readFile('src/styles/tokens.css', 'utf8');
  const primary = /--wk-color-primary:\s*(#[0-9a-f]{6})/i.exec(tokens)?.[1];
  if (primary === undefined) throw new Error('No primary color token.');
  const names = (await readdir(ICONS)).filter((name) => name.endsWith('.svg'));
  expect(names.length).toBeGreaterThan(5);
  // The contrast math is pure, so the page reports colors and the test judges them.
  const failures: string[] = [];
  for (const name of names) {
    const svg = await readFile(path.join(ICONS, name), 'utf8');
    const { pixels } = await page.evaluate(
      async ({ source, side }) => {
        const image = new Image(side, side);
        image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
        await image.decode();
        const canvas = new OffscreenCanvas(side, side);
        const context = canvas.getContext('2d');
        if (context === null) throw new Error('No 2D canvas.');
        context.drawImage(image, 0, 0, side, side);
        return { pixels: [...context.getImageData(0, 0, side, side).data] };
      },
      { source: svg, side: SIDE },
    );
    const drawn = emptyBox();
    const visible = emptyBox();
    // oxlint-disable-next-line unicorn/consistent-function-scoping -- this runs in the page, which cannot see the file scope
    const hex = (value: number) => Math.round(value).toString(16).padStart(2, '0');
    for (let index = 0; index < SIDE * SIDE; index++) {
      const [r = 0, g = 0, b = 0, a = 0] = pixels.slice(index * 4, index * 4 + 4);
      if (a < 200) continue;
      const x = index % SIDE;
      const y = Math.floor(index / SIDE);
      grow(drawn, x, y);
      if (contrastRatio(`#${hex(r)}${hex(g)}${hex(b)}`, primary) >= MINIMUM_CONTRAST.graphic) grow(visible, x, y);
    }
    const lost = [
      visible.left - drawn.left,
      visible.top - drawn.top,
      drawn.right - visible.right,
      drawn.bottom - visible.bottom,
    ];
    if (lost.some((side) => !(side <= SLACK))) failures.push(`${name}: ${lost.join(', ')}`);
  }
  expect(failures).toEqual([]);
});

function emptyBox(): Box {
  return { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
}

function grow(box: Box, x: number, y: number): void {
  box.left = Math.min(box.left, x);
  box.top = Math.min(box.top, y);
  box.right = Math.max(box.right, x);
  box.bottom = Math.max(box.bottom, y);
}

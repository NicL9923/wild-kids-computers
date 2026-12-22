import { expect, test, type Page } from '@playwright/test';
import { PAINT_STUDIO_PATH } from '../../src/features/paint-studio/paths.ts';
import { strings } from '../../src/features/paint-studio/strings.ts';
import { call, waitForBridge } from '../bridge/contract.ts';
import { openRoute, paintedPixels, pixelAt } from '../paint/studioSupport.ts';
import { homeMap, savedProfiles } from '../shell/shellSupport.ts';
import { FIXTURE_PROFILE } from '../support/launchApp.ts';

const profile = { ...FIXTURE_PROFILE, band: 'band-9-12' } as const;
const WHITE = [255, 255, 255, 255];

test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true });

test.beforeEach(async ({ page }) => {
  await page.goto('/?wkc-test=1');
  await waitForBridge(page);
  for (const [name, text] of Object.entries(savedProfiles([profile], profile.id))) {
    expect(await call(page, 'documents.write', name, text)).toMatchObject({ ok: true });
  }
  await page.reload();
  await expect(homeMap(page)).toBeVisible();
  await openRoute(page, `#${PAINT_STUDIO_PATH}`);
});

/** Where the paper shows on screen, and its size in picture pixels. */
async function paper(page: Page) {
  const box = await page.locator('.wk-paint-frame').boundingBox();
  const picture = await page
    .locator('canvas[data-layer="paint"]')
    .evaluate((canvas: HTMLCanvasElement) => ({ width: canvas.width, height: canvas.height }));
  if (box === null) throw new Error('The paper is not on screen.');
  return {
    on: (x: number, y: number) => ({ x: box.x + box.width * x, y: box.y + box.height * y }),
    at: (x: number, y: number) => pixelAt(page, Math.round(picture.width * x), Math.round(picture.height * y)),
    everything: { x: 0, y: 0, ...picture },
  };
}

test('paint lands under the pointer after zooming with the buttons', async ({ page }) => {
  const sheet = await paper(page);
  const zoomIn = page.getByRole('button', { name: strings.zoomIn.text });
  await zoomIn.click();
  await zoomIn.click();

  // Twice as close, the screen's upper left quarter shows the picture from a quarter in.
  const point = sheet.on(0.25, 0.25);
  await page.mouse.click(point.x, point.y);

  await expect.poll(() => sheet.at(0.375, 0.375)).not.toEqual(WHITE);
  expect(await sheet.at(0.25, 0.25)).toEqual(WHITE);
});

test('two fingers zoom the paper without painting on it, and one finger paints where it touches', async ({ page }) => {
  const sheet = await paper(page);
  const session = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', spread: number) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints:
        type === 'touchEnd'
          ? []
          : [
              { ...sheet.on(0.5 - spread, 0.5), id: 1 },
              { ...sheet.on(0.5 + spread, 0.5), id: 2 },
            ],
    });

  await touch('touchStart', 0.1);
  for (const spread of [0.12, 0.15, 0.18, 0.2]) await touch('touchMove', spread);
  await touch('touchEnd', 0);

  await expect(page.getByRole('button', { name: strings.zoomOut.text })).toBeEnabled();
  expect(await paintedPixels(page, sheet.everything)).toBe(0);

  const point = sheet.on(0.25, 0.5);
  await page.touchscreen.tap(point.x, point.y);

  await expect.poll(() => sheet.at(0.375, 0.5)).not.toEqual(WHITE);
  expect(await sheet.at(0.25, 0.5)).toEqual(WHITE);
});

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

/** Real fingers, at shares of the paper as it first showed. An empty list lifts them all. */
async function fingersOn(page: Page) {
  const sheet = await paper(page);
  const session = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', ...shares: [number, number][]) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: shares.map(([x, y], id) => ({ ...sheet.on(x, y), id })),
    });
  return { sheet, send };
}

/** How close the paper shows: 1 for all of it. */
const scaleOf = (page: Page) =>
  page.locator('.wk-paint-frame').evaluate((frame) => new DOMMatrix(getComputedStyle(frame).transform).a);

/** Twice as close, with "Move around" on. */
async function moveAroundUpClose(page: Page): Promise<void> {
  const zoomIn = page.getByRole('button', { name: strings.zoomIn.text });
  await zoomIn.click();
  await zoomIn.click();
  await page.getByRole('button', { name: strings.moveAround.text }).click();
  await expect.poll(() => scaleOf(page)).toBe(2);
}

test('two fingers still zoom while moving around', async ({ page }) => {
  const { sheet, send } = await fingersOn(page);
  await moveAroundUpClose(page);

  await send('touchStart', [0.3, 0.5]);
  await send('touchStart', [0.3, 0.5], [0.7, 0.5]);
  for (const spread of [0.16, 0.12, 0.1]) await send('touchMove', [0.5 - spread, 0.5], [0.5 + spread, 0.5]);
  await send('touchEnd');

  await expect.poll(() => scaleOf(page)).toBe(1);
  expect(await paintedPixels(page, sheet.everything)).toBe(0);
});

test('a pan the system cancels lets go of the paper', async ({ page }) => {
  const { sheet, send } = await fingersOn(page);
  await moveAroundUpClose(page);

  await send('touchStart', [0.5, 0.5]);
  await send('touchMove', [0.6, 0.5]);
  await send('touchCancel');
  await page.getByRole('button', { name: strings.moveAround.text }).click();
  await send('touchStart', [0.3, 0.3]);
  await send('touchEnd');

  await expect.poll(() => paintedPixels(page, sheet.everything)).toBeGreaterThan(0);
});

/**
 * A phone or tablet that goes to another app may never say how its touches ended. This keeps the
 * ends from the app, as that does, until `hear` is called.
 */
async function loseTouchEnds(page: Page): Promise<() => Promise<void>> {
  const handle = await page.evaluateHandle(() => {
    const swallow = (event: Event): void => event.stopImmediatePropagation();
    const types = ['pointerup', 'pointercancel'];
    for (const type of types) window.addEventListener(type, swallow, true);
    return () => {
      for (const type of types) window.removeEventListener(type, swallow, true);
    };
  });
  return () => handle.evaluate((hear) => hear());
}

for (const { leaving, leave } of [
  { leaving: 'loses focus', leave: () => window.dispatchEvent(new Event('blur')) },
  {
    leaving: 'is hidden',
    leave: () => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
      Reflect.deleteProperty(document, 'visibilityState');
    },
  },
]) {
  test(`one finger paints after the app ${leaving} in the middle of a pinch`, async ({ page }) => {
    const { sheet, send } = await fingersOn(page);
    const hear = await loseTouchEnds(page);
    await send('touchStart', [0.4, 0.5], [0.6, 0.5]);
    await send('touchMove', [0.3, 0.5], [0.7, 0.5]);
    await page.evaluate(leave);
    await send('touchEnd');
    await hear();
    expect(await paintedPixels(page, sheet.everything)).toBe(0);

    await send('touchStart', [0.3, 0.3]);
    await send('touchMove', [0.4, 0.3]);
    await send('touchEnd');

    await expect.poll(() => paintedPixels(page, sheet.everything)).toBeGreaterThan(0);
  });
}

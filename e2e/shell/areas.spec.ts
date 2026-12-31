import { expect, test } from '@playwright/test';
import { AREA_PATH } from '../../src/activityShell/paths.ts';
import { strings } from '../../src/activityShell/strings.ts';
import { openAreasFor } from '../support/areas.ts';
import { BANDS, isBandAtLeast, visualBand } from '../../src/core/bands.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { launchApp, type LaunchedApp } from '../support/launchApp.ts';
import { firstPage, ON_PAGE } from '../support/pages.ts';
import { resizeWindow, saveScreen, settle, WINDOW_SIZES } from '../support/screens.ts';

/** Picture choices are at least twice the band's smallest target. */
const LARGE_TARGET = { 'band-3-5': 144, 'band-6-8': 112, 'band-9-12': 88 } as const;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

for (const band of BANDS) {
  test(`area screens at ${band}: large tiles, every one on a page, Tab in reading order`, async () => {
    test.setTimeout(60_000);
    launched = await launchApp({ band });
    const { page } = launched;
    for (const size of WINDOW_SIZES) {
      await resizeWindow(launched, size);
      for (const area of openAreasFor(band)) {
        await page.evaluate(
          (hash) => {
            window.location.hash = hash;
          },
          `#${AREA_PATH(area)}`,
        );
        await expect(page.locator(`.wk-area-screen[data-area="${area}"] ${ON_PAGE}`).first()).toBeVisible();
        await firstPage(page);
        await settle(page);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(
          area === 'early-learning' && isBandAtLeast(band, 'band-9-12')
            ? strings['early-learning-older'].text
            : strings[area].text,
        );
        if (band !== 'band-3-5') {
          // The heading names the area; the instruction line says only what to do.
          const choose = isBandAtLeast(band, 'band-9-12') ? strings.chooseActivity : strings.pickAGame;
          await expect(page.locator('.wk-instruction')).toHaveText(choose.text);
        }

        const tabs = page.locator('[data-group-tab]');
        const tabCount = await tabs.count();
        const expectedIds: string[] = [];
        if (tabCount > 1) {
          // Walk each group tab first so we know every activity the area offers.
          for (let index = 0; index < tabCount; index += 1) {
            await tabs.nth(index).click();
            const groupIds = await page
              .locator('[data-activity-tile]')
              .evaluateAll((elements) => elements.map((element) => element.getAttribute('data-activity-tile') ?? ''));
            expectedIds.push(...groupIds);
          }
          await tabs.first().click();
          await firstPage(page);
          await settle(page);
        } else {
          expectedIds.push(
            ...(await page
              .locator('[data-activity-tile]')
              .evaluateAll((elements) => elements.map((element) => element.getAttribute('data-activity-tile') ?? ''))),
          );
        }
        const seen: string[] = [];
        const next = page.locator('[data-pages="next"]');
        for (;;) {
          const boxes = await page.locator(`${ON_PAGE} [data-activity-tile]`).evaluateAll((elements) =>
            elements.map((element) => {
              const box = element.getBoundingClientRect();
              return {
                id: element.getAttribute('data-activity-tile') ?? '',
                top: box.top,
                left: box.left,
                right: box.right,
                bottom: box.bottom,
                width: box.width,
                height: box.height,
              };
            }),
          );
          for (const box of boxes) {
            const where = `${area} ${box.id}`;
            expect(Math.min(box.width, box.height), where).toBeGreaterThanOrEqual(LARGE_TARGET[visualBand(band)]);
            // Whole inside the window, so nothing needs scrolling.
            expect(Math.min(box.left, box.top), where).toBeGreaterThanOrEqual(0);
            expect(box.right, where).toBeLessThanOrEqual(size.width);
            expect(box.bottom, where).toBeLessThanOrEqual(size.height);
          }
          // Reading order, row by row, is the order Tab visits the tiles.
          const reading = boxes.toSorted((a, b) => Math.round(a.top - b.top) || a.left - b.left).map((box) => box.id);
          expect(
            boxes.map((box) => box.id),
            `${area} tab order`,
          ).toEqual(reading);
          seen.push(...reading);
          if (!(await next.isVisible()) || (await next.getAttribute('aria-disabled')) === 'true') break;
          await next.click();
        }
        expect(seen, `${area} pages`).toEqual(expectedIds);
        await firstPage(page);
        if (size === WINDOW_SIZES[0]) await expectAccessible(page);
        await saveScreen(page, band, `area-${area}-${String(size.width)}x${String(size.height)}`);
      }
    }
  });
}

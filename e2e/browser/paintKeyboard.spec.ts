import { expect, test, type Page } from '@playwright/test';
import { PAINT_STUDIO_PATH } from '../../src/features/paint-studio/paths.ts';
import { strings } from '../../src/features/paint-studio/strings.ts';
import { call, waitForBridge } from '../bridge/contract.ts';
import { openRoute } from '../paint/studioSupport.ts';
import { homeMap, savedProfiles } from '../shell/shellSupport.ts';
import { FIXTURE_PROFILE } from '../support/launchApp.ts';

const profile = { ...FIXTURE_PROFILE, band: 'band-6-8' } as const;

test.use({ hasTouch: true });

/** Chromium here has no on-screen keyboard, so the page is told how much of it still shows. */
async function showOnly(page: Page, height: number) {
  await page.evaluate((visible) => {
    const viewport = window.visualViewport;
    if (viewport === null) throw new Error('No visual viewport.');
    Object.defineProperty(viewport, 'height', { configurable: true, value: visible });
    viewport.dispatchEvent(new Event('resize'));
  }, height);
}

async function startTyping(page: Page) {
  await page.goto('/?wkc-test=1');
  await waitForBridge(page);
  for (const [name, text] of Object.entries(savedProfiles([profile], profile.id))) {
    expect(await call(page, 'documents.write', name, text)).toMatchObject({ ok: true });
  }
  await page.reload();
  await expect(homeMap(page)).toBeVisible();
  await openRoute(page, `#${PAINT_STUDIO_PATH}`);
  await page.locator('[data-tool="text"]').click();
  await page.locator('.wk-paint-frame').click();
  const box = page.getByRole('textbox', { name: strings.textEntry.text });
  await expect(box).toBeFocused();
  return box;
}

const bottomOf = (page: Page, selector: string) =>
  page.locator(selector).evaluate((element) => element.getBoundingClientRect().bottom);

for (const [name, view, visible] of [
  ['sideways', { width: 1180, height: 820 }, 398],
  ['upright', { width: 820, height: 1180 }, 780],
] as const) {
  test.describe(`an iPad held ${name}`, () => {
    test.use({ viewport: view });

    test('the paper and the words being typed stay above the on-screen keyboard', async ({ page }) => {
      const box = await startTyping(page);
      const before = await page.locator('.wk-paint-window').boundingBox();

      await showOnly(page, visible);
      await box.pressSequentially('HELLO');

      await expect.poll(() => bottomOf(page, '.wk-paint-window')).toBeLessThan(visible);
      expect(await bottomOf(page, '.wk-paint-text-caret')).toBeLessThan(visible);
      const field = await box.boundingBox();
      const place = await page.getByRole('button', { name: strings.placeText.text }).boundingBox();
      for (const control of [field, place]) {
        if (control === null) throw new Error('A typing control is not on screen.');
        expect(control.y + control.height).toBeLessThanOrEqual(visible);
      }
      expect((await page.locator('.wk-paint-window').boundingBox())?.height).toBeGreaterThan(150);
      await page.screenshot({ path: test.info().outputPath('typing.png') });

      // The keyboard goes, and the paper takes its room back.
      await showOnly(page, view.height);
      await expect.poll(() => page.locator('.wk-paint-window').boundingBox()).toEqual(before);
    });
  });
}

test.describe('an iPhone held sideways', () => {
  // What an iPhone's 750 by 381 points show, fitted to the layout.
  test.use({ viewport: { width: 1260, height: 640 } });

  test('the button stands beside the box, which the keyboard leaves in sight', async ({ page }) => {
    const box = await (await startTyping(page)).boundingBox();
    const place = await page.getByRole('button', { name: strings.placeText.text }).boundingBox();
    if (box === null || place === null) throw new Error('A typing control is not on screen.');
    expect(box.width).toBeGreaterThan(300);
    expect(place.x).toBeGreaterThan(box.x + box.width);
    expect(place.y + place.height / 2).toBeLessThan(box.y + box.height);
    await page.screenshot({ path: test.info().outputPath('typing.png') });
  });

  test('nothing moves where the paper and the words cannot both fit', async ({ page }) => {
    await startTyping(page);
    const before = await page.locator('.wk-paint-window').boundingBox();
    await showOnly(page, 298);
    expect(await page.locator('.wk-paint-window').boundingBox()).toEqual(before);
  });
});

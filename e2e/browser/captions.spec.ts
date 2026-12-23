import { expect, test, type Locator, type Page } from '@playwright/test';
import { ACTIVITY_PATH, AREA_PATH } from '../../src/activityShell/paths.ts';
import { HOME_PATH } from '../../src/app/paths.ts';
import type { Band } from '../../src/core/bands.ts';
import { call, waitForBridge } from '../bridge/contract.ts';
import { savedProfiles } from '../shell/shellSupport.ts';
import { FIXTURE_PROFILE } from '../support/launchApp.ts';
import { turnTo } from '../support/pages.ts';

/*
 * "Show the words" takes a strip off the bottom of every screen. These run at the smallest window
 * the app supports, where the screens have the least height to give.
 */

test.use({ viewport: { width: 1024, height: 640 } });

async function start(page: Page, band: Band, settings: object, path: string): Promise<void> {
  const profile = { ...FIXTURE_PROFILE, band };
  await page.goto('/?wkc-test=1');
  await waitForBridge(page);
  for (const [name, text] of Object.entries(savedProfiles([profile], profile.id, settings))) {
    expect(await call(page, 'documents.write', name, text)).toMatchObject({ ok: true });
  }
  await page.goto(`/?wkc-test=1#${path}`);
  await page.reload();
}

async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (found === null) throw new Error(`Not on screen: ${String(locator)}`);
  return found;
}

const bottom = async (locator: Locator) => {
  const { y, height } = await box(locator);
  return y + height;
};

const strip = (page: Page) => page.locator('.wk-caption-line');

test('the words can be read by the youngest children', async ({ page }) => {
  await start(page, 'band-3-5', { captions: true }, HOME_PATH);
  await expect(strip(page)).toHaveText(/\w/);
  // Hidden reading text is a 1 px box, and a strip with no room for a line is all padding.
  expect((await box(strip(page))).height).toBeGreaterThan(60);
  expect((await box(strip(page))).width).toBe(1024);
});

test('every place on the home map stays above the words', async ({ page }) => {
  await start(page, 'band-9-12', { captions: true, textSize: 'larger' }, HOME_PATH);
  const places = page.locator('[data-place]');
  await expect(places.first()).toBeVisible();
  const top = (await box(strip(page))).y;
  for (const place of await places.all()) expect(await bottom(place)).toBeLessThanOrEqual(top);
});

test('the last page of a long list stays above the words', async ({ page }) => {
  await start(page, 'band-9-12', { captions: true }, AREA_PATH('early-learning'));
  const last = page.locator('[data-activity-tile]').last();
  await turnTo(page, last);
  await expect(last).toBeVisible();
  expect(await bottom(last)).toBeLessThanOrEqual((await box(strip(page))).y);
});

for (const captions of [false, true]) {
  test(`the key card holds both letters, clear of the keyboard, words ${captions ? 'shown' : 'off'}`, async ({
    page,
  }) => {
    await start(page, 'band-3-5', { captions }, ACTIVITY_PATH('find-the-key'));
    const card = page.locator('.findkey-card');
    await expect(card).toBeVisible();
    const cardBox = await box(card);
    // The letter is what this activity is about, so it never shrinks to the size of a key.
    expect(cardBox.height).toBeGreaterThan(120);
    for (const letter of [page.locator('.findkey-upper'), page.locator('.findkey-lower')]) {
      expect((await box(letter)).y).toBeGreaterThanOrEqual(cardBox.y);
      expect(await bottom(letter)).toBeLessThanOrEqual(cardBox.y + cardBox.height);
    }
    expect(cardBox.y + cardBox.height).toBeLessThanOrEqual((await box(page.locator('.keypic'))).y);
  });
}

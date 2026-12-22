import { expect, test } from '@playwright/test';
import { call, waitForBridge } from '../bridge/contract.ts';
import { galleryIds, openStudio, screenPoint } from '../paint/studioSupport.ts';
import { homeMap, savedProfiles } from '../shell/shellSupport.ts';
import { FIXTURE_PROFILE } from '../support/launchApp.ts';

// A browser or tablet can go back, unlike the desktop app, so leaving that way has to save.
test('going back in history keeps an open stroke', async ({ page }) => {
  const profile = { ...FIXTURE_PROFILE, band: 'band-3-5' } as const;
  await page.goto('/?wkc-test=1');
  await waitForBridge(page);
  for (const [name, text] of Object.entries(savedProfiles([profile], profile.id))) {
    expect(await call(page, 'documents.write', name, text)).toMatchObject({ ok: true });
  }
  await page.reload();
  await expect(homeMap(page)).toBeVisible();
  await openStudio(page);

  // The sticky pen: a click puts it down and a move paints. It stays down, so the stroke is open.
  const from = await screenPoint(page, 300, 500);
  const to = await screenPoint(page, 900, 500);
  await page.mouse.click(from.x, from.y);
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await expect(page.locator('.wk-paint-frame')).toHaveAttribute('data-pen', 'down');
  expect(await galleryIds(page)).toEqual([]);

  await page.evaluate(() => window.history.back());
  await expect(page.locator('.wk-paint-screen')).toHaveCount(0);
  await expect.poll(() => galleryIds(page)).toHaveLength(1);
});

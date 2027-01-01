import { expect, test } from '@playwright/test';
import { strings as cornerStrings } from '../../src/app/parent-corner/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { openBrowserApp } from '../support/browserProfile.ts';
import { saveScreen, settle } from '../support/screens.ts';
import { openCornerTab, openParentCorner } from '../shell/shellSupport.ts';

const DAY_1 = Date.UTC(2026, 10, 10, 15, 0);
const DAY_2 = Date.UTC(2026, 10, 11, 15, 0);

const PROGRESS = {
  'count-the-flowers': {
    difficulty: 3,
    daysPracticed: ['2026-11-10', '2026-11-11'],
    recentRounds: [
      { mistakes: 0, hintsUsed: 0, level: 3, lookBand: 'band-3-5' as const, at: DAY_1 },
      { mistakes: 0, hintsUsed: 0, level: 3, lookBand: 'band-3-5' as const, at: DAY_1 + 60_000 },
      { mistakes: 0, hintsUsed: 0, level: 3, lookBand: 'band-3-5' as const, at: DAY_2 },
    ],
  },
  'find-the-key': {
    difficulty: 1,
    daysPracticed: ['2026-11-10'],
    recentRounds: [
      { mistakes: 3, hintsUsed: 1, level: 1, lookBand: 'band-3-5' as const, at: DAY_1 },
      { mistakes: 4, hintsUsed: 0, level: 1, lookBand: 'band-3-5' as const, at: DAY_1 + 60_000 },
      { mistakes: 2, hintsUsed: 1, level: 1, lookBand: 'band-3-5' as const, at: DAY_1 + 120_000 },
    ],
  },
};

test('parent corner overview, reach, first shelf, and visibility fit a phone and 200% text cleanly', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openBrowserApp(page, {
    band: 'band-3-5',
    settings: { firstShelf: true },
    progress: PROGRESS,
  });

  await openParentCorner(page);

  // Overview on portrait phone.
  await expect(page.getByRole('region', { name: cornerStrings.overviewSummary.text })).toBeVisible();
  await expectAccessible(page);
  await settle(page);
  await saveScreen(page, 'band-9-12', 'c8-phone-overview');
  const overviewOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overviewOverflow).toBeLessThanOrEqual(4);

  // Child settings (First shelf, Reach, What this child sees) on portrait phone.
  await openCornerTab(page, 'settings');
  await page.locator('[data-section="visibility"]').scrollIntoViewIfNeeded();
  await expect(page.getByLabel(cornerStrings.visibilitySearch.text)).toBeVisible();
  await expectAccessible(page);
  await settle(page);
  await saveScreen(page, 'band-9-12', 'c8-phone-visibility');
  const settingsOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(settingsOverflow).toBeLessThanOrEqual(4);

  // Landscape phone (844x390) with 200% root text size.
  await page.setViewportSize({ width: 844, height: 390 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  await page.locator('[data-section="reach"]').scrollIntoViewIfNeeded();
  await expectAccessible(page);
  await settle(page);
  await saveScreen(page, 'band-9-12', 'c8-phone-landscape-200pct');
  const landscapeOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(landscapeOverflow).toBeLessThanOrEqual(4);
});

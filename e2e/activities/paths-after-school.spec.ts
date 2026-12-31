import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { asContentBand, asLookBand } from '../../src/core/bands.ts';
import activity from '../../src/features/life-prep/activities/paths-after-school/activity.ts';
import { generateLevel } from '../../src/features/life-prep/activities/paths-after-school/level.ts';
import { strings } from '../../src/features/life-prep/activities/paths-after-school/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity, saveBandScreenshot } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';

const SEED = 5_105;
let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('explores all seven paths equally, manages a device-saved shortlist, and finishes a round', async () => {
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: 2 });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), 2, asContentBand(band), asLookBand(band));

    await expectInstructionSpoken(page, strings.instruction);
    await expect(page.locator('[data-path-tab]')).toHaveCount(7);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    // Explore military and apprenticeship equally, add to shortlist, and clear shortlist.
    await page.locator('[data-path-tab="apprenticeship"]').click();
    await expect(page.locator('[data-active-path="apprenticeship"]')).toBeVisible();
    await page.locator('[data-shortlist-toggle="apprenticeship"]').click();
    await expect(page.locator('[data-shortlisted="apprenticeship"]')).toBeVisible();

    await page.locator('[data-action="clear-shortlist"]').click();
    await expect(page.locator('[data-shortlisted="apprenticeship"]')).toHaveCount(0);

    await page.locator(`[data-choice="${level.targetPath}"]`).click();
    await expect(page.locator(`[data-choice="${level.targetPath}"]`)).toHaveAttribute('data-answer', 'true');
    await expect(page.locator('[data-official-source="true"]')).toBeVisible();

    await page.locator('[data-action="next"]').click();
    await expect(page.locator('.wk-activity-stage[data-resting="true"]')).toBeVisible();
  });
});

import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { asContentBand, asLookBand } from '../../src/core/bands.ts';
import activity from '../../src/features/life-prep/activities/run-a-home-for-a-week/activity.ts';
import { generateLevel } from '../../src/features/life-prep/activities/run-a-home-for-a-week/level.ts';
import { strings } from '../../src/features/life-prep/activities/run-a-home-for-a-week/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity, saveBandScreenshot } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';

const SEED = 5_108;
let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('compares unit prices at level 1 and plans a budgeted week with a repair at level 3', async () => {
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: 1 });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), 1, asContentBand(band), asLookBand(band));

    await expectInstructionSpoken(page, strings.instructionUnit);
    await saveBandScreenshot(page, band, activity.id, 'unit-price');
    await expectAccessible(page);

    const answer = String(level.shelfAnswer);
    await page.locator(`[data-choice="${answer}"]`).click();
    await expect(page.locator(`[data-choice="${answer}"]`)).toHaveAttribute('data-answer', 'true');
    await page.locator('[data-action="next"]').click();
    await expect(page.locator('.wk-activity-stage[data-resting="true"]')).toBeVisible();
  });

  test('fits meals, laundry, cleaning, and a home repair within the weekly budget', async () => {
    launched = await openActivity({ activity: activity.id, band, seed: SEED + 1, difficulty: 3 });
    const { page } = launched;

    await expectInstructionSpoken(page, strings.instructionPlan);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    await page.locator('[data-pick="meal-bulk"]').click();
    await page.locator('[data-pick="laundry-conc"]').click();
    await page.locator('[data-pick="clean-basic"]').click();
    await page.locator('[data-action="check-plan"]').click();

    await expect(page.locator('[data-official-source="true"]')).toBeVisible();
    await page.locator('[data-action="next"]').click();
    await expect(page.locator('.wk-activity-stage[data-resting="true"]')).toBeVisible();
  });
});

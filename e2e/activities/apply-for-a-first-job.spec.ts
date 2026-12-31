import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { asContentBand, asLookBand } from '../../src/core/bands.ts';
import activity from '../../src/features/life-prep/activities/apply-for-a-first-job/activity.ts';
import { generateLevel } from '../../src/features/life-prep/activities/apply-for-a-first-job/level.ts';
import { strings } from '../../src/features/life-prep/activities/apply-for-a-first-job/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity, saveBandScreenshot } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';

const SEED = 5_110;
let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('chooses résumé items and honest interview answers for a pretend applicant with no free-text typing', async () => {
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: 4 });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), 4, asContentBand(band), asLookBand(band));

    await expect(page.locator('.lp-stage')).toBeVisible();
    await expectInstructionSpoken(page, strings.instruction);
    await expect(page.locator('.wk-activity-stage input, .wk-activity-stage textarea')).toHaveCount(0);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    await page.locator(`[data-choice="${level.resumeAnswer}"]`).click();
    await expect(page.locator(`[data-choice="${level.resumeAnswer}"]`)).toHaveAttribute('data-answer', 'true');
    await page.locator('[data-action="next"]').click();

    await saveBandScreenshot(page, band, activity.id, 'interview');
    await page.locator(`[data-choice="${level.interviewAnswer}"]`).click();
    await expect(page.locator(`[data-choice="${level.interviewAnswer}"]`)).toHaveAttribute('data-answer', 'true');
    await expect(page.locator('[data-official-source="true"]')).toBeVisible();

    await page.locator('[data-action="next"]').click();
    await expect(page.locator('.wk-activity-stage[data-resting="true"]')).toBeVisible();
  });
});

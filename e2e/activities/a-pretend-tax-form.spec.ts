import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { asContentBand, asLookBand } from '../../src/core/bands.ts';
import activity from '../../src/features/life-prep/activities/a-pretend-tax-form/activity.ts';
import { generateLevel } from '../../src/features/life-prep/activities/a-pretend-tax-form/level.ts';
import { strings } from '../../src/features/life-prep/activities/a-pretend-tax-form/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity, saveBandScreenshot } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';

const SEED = 5_104;
let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('fills in taxable income and works out refund vs amount owed on a pretend tax return', async () => {
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: 3 });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), 3, asContentBand(band), asLookBand(band));

    await expect(page.locator('.lp-stage')).toBeVisible();
    await expectInstructionSpoken(page, strings.instruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    const step1Key = String(level.step1AnswerCents);
    await page.locator(`[data-choice="${step1Key}"]`).click();
    await expect(page.locator(`[data-choice="${step1Key}"]`)).toHaveAttribute('data-answer', 'true');
    await page.locator('[data-action="next"]').click();

    await page.locator(`[data-choice="${level.step2AnswerId}"]`).click();
    await expect(page.locator(`[data-choice="${level.step2AnswerId}"]`)).toHaveAttribute('data-answer', 'true');
    await expect(page.locator('[data-official-source="true"]')).toBeVisible();

    await page.locator('[data-action="next"]').click();
    await expect(page.locator('.wk-activity-stage[data-resting="true"]')).toBeVisible();
  });
});

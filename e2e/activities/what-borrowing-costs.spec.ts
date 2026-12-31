import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { asContentBand, asLookBand } from '../../src/core/bands.ts';
import activity from '../../src/features/life-prep/activities/what-borrowing-costs/activity.ts';
import { generateLevel } from '../../src/features/life-prep/activities/what-borrowing-costs/level.ts';
import { strings } from '../../src/features/life-prep/activities/what-borrowing-costs/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity, saveBandScreenshot } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';

const SEED = 5_103;
let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('compares paying in full, card minimums, and a fixed loan with exact interest', async () => {
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: 3 });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), 3, asContentBand(band), asLookBand(band));
    const answerKey = String(level.amountAnswer);

    await expect(page.locator('.lp-stage')).toBeVisible();
    await expectInstructionSpoken(page, strings.instruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    await page.locator(`[data-choice="${answerKey}"]`).click();
    await expect(page.locator(`[data-choice="${answerKey}"]`)).toHaveAttribute('data-answer', 'true');
    await expect(page.locator('[data-official-source="true"]')).toBeVisible();

    await page.locator('[data-action="next"]').click();
    await expect(page.locator('.wk-activity-stage[data-resting="true"]')).toBeVisible();
  });

  test('taps the winning borrowing card directly on the comparison statement at level 4', async () => {
    launched = await openActivity({ activity: activity.id, band, seed: SEED + 1, difficulty: 4 });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED + 1, 0), 4, asContentBand(band), asLookBand(band));

    await expectAccessible(page);
    const cardBtn = page.locator(`.lp-doc [data-choice="${String(level.planAnswer)}"]`);
    await cardBtn.click();
    await expect(cardBtn).toHaveAttribute('data-answer', 'true');
    await page.locator('[data-action="next"]').click();
    await expect(page.locator('.wk-activity-stage[data-resting="true"]')).toBeVisible();
  });
});

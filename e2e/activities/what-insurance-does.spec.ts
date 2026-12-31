import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { asContentBand, asLookBand } from '../../src/core/bands.ts';
import activity from '../../src/features/life-prep/activities/what-insurance-does/activity.ts';
import { generateLevel } from '../../src/features/life-prep/activities/what-insurance-does/level.ts';
import { strings } from '../../src/features/life-prep/activities/what-insurance-does/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity, saveBandScreenshot } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';

const SEED = 5_109;
let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('works out deductible payouts and checks exclusions on a pretend insurance policy', async () => {
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: 2 });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), 2, asContentBand(band), asLookBand(band));
    const answerKey = String(level.amountAnswerCents);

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

  test('identifies $0 insurer payout for an excluded peril at level 3', async () => {
    launched = await openActivity({ activity: activity.id, band, seed: SEED + 2, difficulty: 3 });
    const { page } = launched;

    await saveBandScreenshot(page, band, activity.id, 'exclusion');
    await expectAccessible(page);
    await page.locator('[data-choice="0"]').click();
    await expect(page.locator('[data-choice="0"]')).toHaveAttribute('data-answer', 'true');
    await page.locator('[data-action="next"]').click();
    await expect(page.locator('.wk-activity-stage[data-resting="true"]')).toBeVisible();
  });
});

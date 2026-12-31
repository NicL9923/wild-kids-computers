import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { asContentBand, asLookBand } from '../../src/core/bands.ts';
import activity from '../../src/features/life-prep/activities/rent-a-place/activity.ts';
import { generateLevel } from '../../src/features/life-prep/activities/rent-a-place/level.ts';
import { strings } from '../../src/features/life-prep/activities/rent-a-place/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity, saveBandScreenshot } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';

const SEED = 5_107;
let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('sums move-in cash and marks the risky clause directly on the lease document', async () => {
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: 3 });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), 3, asContentBand(band), asLookBand(band));

    await expect(page.locator('.lp-stage')).toBeVisible();
    await expectInstructionSpoken(page, strings.instruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    const costKey = String(level.costAnswerCents);
    await page.locator(`[data-choice="${costKey}"]`).click();
    await expect(page.locator(`[data-choice="${costKey}"]`)).toHaveAttribute('data-answer', 'true');
    await page.locator('[data-action="next"]').click();

    // Clauses sit directly on the lease document itself, not in a separate right-hand list.
    await saveBandScreenshot(page, band, activity.id, 'lease');
    const leaseClause = page.locator(`.lp-doc [data-choice="${level.riskyClause}"]`);
    await leaseClause.click();
    await expect(leaseClause).toHaveAttribute('data-answer', 'true');
    await expect(page.locator('[data-official-source="true"]')).toBeVisible();

    await page.locator('[data-action="next"]').click();
    await expect(page.locator('.wk-activity-stage[data-resting="true"]')).toBeVisible();
  });
});

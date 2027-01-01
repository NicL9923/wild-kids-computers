import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { asContentBand, asLookBand } from '../../src/core/bands.ts';
import activity from '../../src/features/life-prep/activities/a-month-of-money/activity.ts';
import { generateLevel } from '../../src/features/life-prep/activities/a-month-of-money/level.ts';
import { strings } from '../../src/features/life-prep/activities/a-month-of-money/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity, saveBandScreenshot } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';

const SEED = 5_102;
let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('balances four-week cash flow and timing, then adjusts for a surprise bill on the calendar', async () => {
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: 3 });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), 3, asContentBand(band), asLookBand(band));

    await expect(page.locator('.lp-stage')).toBeVisible();
    await expect(page.locator('[data-week]')).toHaveCount(4);
    await expectInstructionSpoken(page, strings.instruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    // Move savings to Week 3 (after Day 15 payday), raise savings to goal, and trim wants.
    await page.locator('[data-savings-week="3"]').click();
    const savingsSteps = Math.max(0, (level.savingsGoalCents - level.starting.savings) / level.stepCents);
    for (let i = 0; i < savingsSteps; i += 1) {
      await page.locator('[data-adjust="savings-up"]').click();
    }
    const diningSteps = level.starting.dining / level.stepCents;
    for (let i = 0; i < diningSteps; i += 1) {
      await page.locator('[data-adjust="dining-down"]').click();
    }
    const funSteps = level.starting.fun / level.stepCents;
    for (let i = 0; i < funSteps; i += 1) {
      await page.locator('[data-adjust="fun-down"]').click();
    }

    await page.locator('[data-action="check-plan"]').click();
    await expect(page.locator('[data-action="next"]')).toBeVisible();
    await page.locator('[data-action="next"]').click();

    // Phase 2: surprise bill lands on a week card.
    await expect(page.locator('[data-surprise-bill]')).toBeVisible();
    await saveBandScreenshot(page, band, activity.id, 'surprise');
    const gearSteps = level.starting.gear / level.stepCents;
    for (let i = 0; i < gearSteps; i += 1) {
      await page.locator('[data-adjust="gear-down"]').click();
    }
    await page.locator('[data-action="check-plan"]').click();
    await expect(page.locator('[data-official-source="true"]')).toBeVisible();
    await page.locator('[data-action="next"]').click();
    await expect(page.locator('.wk-activity-stage')).toHaveAttribute('data-resting', 'true');
  });
});

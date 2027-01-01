import { expect, test } from '@playwright/test';
import { strings as deeperStrings } from '../../src/activityShell/deeper/strings.ts';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/early-learning/activities/four-sided-shapes/activity.ts';
import { generateLevel } from '../../src/features/early-learning/activities/four-sided-shapes/level.ts';
import { strings } from '../../src/features/early-learning/activities/four-sided-shapes/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import {
  expectInstructionSpoken,
  forEachBand,
  openActivity,
  saveBandScreenshot,
  spokenIds,
} from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { rangeOf } from '../support/reading.ts';

const SEED = 5_202;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('picks every matching shape, hints on early check, and completes when done', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expect(page.locator('.fss-card[data-shape]')).toHaveCount(level.items.length);
    await expectInstructionSpoken(page, strings[`rule-${level.rule}`]);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    // Check early -> gentle hint without count.
    await page.locator('[data-few-done="true"]').click();
    await expect(page.locator('[data-few-hint]')).toBeVisible();
    await expect.poll(() => spokenIds(page)).toContain(deeperStrings.stillAnother.id);

    // Pick every matching shape.
    for (const id of level.matchingIds) {
      await page.locator(`.fss-card[data-shape="${id}"]`).click();
      await expect(page.locator(`.fss-card[data-shape="${id}"]`)).toHaveAttribute('data-found', 'true');
    }

    await page.locator('[data-few-done="true"]').click();
    await expect.poll(() => spokenIds(page)).toContain(feedback.youDidIt.id);
    await expect(page.locator('.wk-activity-stage')).toHaveAttribute('data-resting', 'true');
    await saveBandScreenshot(page, band, `${activity.id}-done`);
  });
});

import { expect, test } from '@playwright/test';
import { strings as deeperStrings } from '../../src/activityShell/deeper/strings.ts';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/early-learning/activities/ways-to-make-ten/activity.ts';
import { generateLevel } from '../../src/features/early-learning/activities/ways-to-make-ten/level.ts';
import { strings } from '../../src/features/early-learning/activities/ways-to-make-ten/strings.ts';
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

const SEED = 5_101;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('hints gently without a count when checked early, then finishes once all pairs are found', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expect(page.locator('[data-target]')).toHaveAttribute('data-target', String(level.target));
    await expectInstructionSpoken(page, strings.instruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    // Checking early shows a gentle hint for a missed pair (never a count of what is left).
    await page.locator('[data-few-done="true"]').click();
    await expect(page.locator('[data-few-hint]')).toBeVisible();
    await expect.poll(() => spokenIds(page)).toContain(strings.tryStartingWith.id);

    // Find every expected pair.
    for (const pair of level.expectedPairs) {
      await page.locator(`[data-number="${String(pair.a)}"]`).click();
      await page.locator(`[data-number="${String(pair.b)}"]`).click();
      await expect(page.locator(`[data-found-way="${pair.key}"]`)).toBeVisible();
    }

    // Re-entering an already found pair says so calmly.
    const first = level.expectedPairs[0];
    if (first !== undefined) {
      await page.locator(`[data-number="${String(first.b)}"]`).click();
      await page.locator(`[data-number="${String(first.a)}"]`).click();
      await expect.poll(() => spokenIds(page)).toContain(deeperStrings.alreadyFound.id);
    }

    // Child decides they are done.
    await page.locator('[data-few-done="true"]').click();
    await expect.poll(() => spokenIds(page)).toContain(feedback.youDidIt.id);
    await expect(page.locator('.wk-activity-stage')).toHaveAttribute('data-resting', 'true');
    await saveBandScreenshot(page, band, `${activity.id}-done`);
  });
});

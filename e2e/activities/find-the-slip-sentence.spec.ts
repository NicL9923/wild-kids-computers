import { expect, test } from '@playwright/test';
import { strings as deeperStrings } from '../../src/activityShell/deeper/strings.ts';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import activity from '../../src/features/early-learning/activities/find-the-slip-sentence/activity.ts';
import { generateLevel } from '../../src/features/early-learning/activities/find-the-slip-sentence/level.ts';
import { strings } from '../../src/features/early-learning/activities/find-the-slip-sentence/strings.ts';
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

const SEED = 5_404;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('spots the slipped sentence part, picks the right fix, and hears why', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expect(page.locator('[data-slip-step]')).toHaveCount(level.puzzle.steps.length);
    await expectInstructionSpoken(page, strings.instruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    await page.locator(`[data-slip-step="${level.puzzle.slipStepId}"]`).click();
    await expect(page.locator('[data-slip-phase="fix"]')).toBeVisible();
    await expect.poll(() => spokenIds(page)).toContain(deeperStrings.stepHasSlip.id);

    await page.locator(`[data-slip-fix="${level.puzzle.correctFixId}"]`).click();
    await expect(page.locator('[data-slip-fixed="true"]')).toBeVisible();
    await expect.poll(() => spokenIds(page)).toContain(strings[level.why].id);
    await expect(page.locator('.wk-activity-stage')).toHaveAttribute('data-resting', 'true');
    await saveBandScreenshot(page, band, `${activity.id}-fixed`);
  });
});

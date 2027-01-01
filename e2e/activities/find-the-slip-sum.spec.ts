import { expect, test } from '@playwright/test';
import { strings as deeperStrings } from '../../src/activityShell/deeper/strings.ts';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import activity from '../../src/features/early-learning/activities/find-the-slip-sum/activity.ts';
import { generateLevel } from '../../src/features/early-learning/activities/find-the-slip-sum/level.ts';
import { strings } from '../../src/features/early-learning/activities/find-the-slip-sum/strings.ts';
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

const SEED = 5_303;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('spots the slipped math step, picks the true fix, and hears character thanks', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expect(page.locator('[data-slip-step]')).toHaveCount(level.puzzle.steps.length);
    await expectInstructionSpoken(page, strings.instruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    // Clicking a valid step gives a gentle nudge and stays in find phase.
    const okStep = level.puzzle.steps.find((s) => s.id !== level.puzzle.slipStepId);
    if (okStep !== undefined) {
      await page.locator(`[data-slip-step="${okStep.id}"]`).click();
      await expect(page.locator('[data-slip-phase="find"]')).toBeVisible();
    }

    // Spot the slip -> fix choices appear.
    await page.locator(`[data-slip-step="${level.puzzle.slipStepId}"]`).click();
    await expect(page.locator('[data-slip-phase="fix"]')).toBeVisible();
    await expect.poll(() => spokenIds(page)).toContain(deeperStrings.stepHasSlip.id);
    await saveBandScreenshot(page, band, `${activity.id}-fix`);

    // Pick the right fix -> fixed confirmation and round completes.
    await page.locator(`[data-slip-fix="${level.puzzle.correctFixId}"]`).click();
    await expect(page.locator('[data-slip-fixed="true"]')).toBeVisible();
    await expect.poll(() => spokenIds(page)).toContain(strings.fixedWhy.id);
    await expect(page.locator('.wk-activity-stage')).toHaveAttribute('data-resting', 'true');
  });
});

import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import activity from '../../src/features/toy-desktop/lessons/wake-charge-sleep/activity.ts';
import { generateLevel } from '../../src/features/toy-desktop/lessons/wake-charge-sleep/level.ts';
import { strings } from '../../src/features/toy-desktop/lessons/wake-charge-sleep/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity, spokenIds } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { rangeOf } from '../support/reading.ts';
import { clickCenter, saveReviewScreenshot } from '../support/toyDesktop.ts';

const SEED = 4_111;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('@click-to-place wakes, plugs in, and finishes the computer care round', async () => {
    const { max } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: max });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), max, band);
    await expectInstructionSpoken(page, strings.instruction);
    await expect(page.locator('[data-phase="asleep"]')).toBeVisible();
    await saveReviewScreenshot(page, band, activity.id);
    await expectAccessible(page);

    // Step 1: wake with the key button.
    await clickCenter(page, page.locator('[data-wake-button]'));
    await expect(page.locator('[data-phase="charge"]')).toBeVisible();
    await saveReviewScreenshot(page, band, `${activity.id}-charge`);

    // Step 2: click to pick up the plug, click to place in the socket.
    await clickCenter(page, page.locator('[data-plug]'));
    await clickCenter(page, page.locator('[data-socket]'));
    await expect(page.locator('[data-socket][data-plugged="true"]')).toBeVisible();

    // Step 3: sleep or shut down according to the seeded level.
    await expect(page.locator('[data-phase="finish"]')).toBeVisible();
    const target = level.finalAction === 'shut-down' ? '[data-shutdown-button]' : '[data-sleep-button]';
    await clickCenter(page, page.locator(target));
    await expect(page.locator('[data-phase="done"]')).toBeVisible();
    const doneSay = level.finalAction === 'shut-down' ? strings.shutDownNow : strings.sleepingNow;
    await expect.poll(() => spokenIds(page)).toContain(doneSay.id);
    // Confirm the shell actually moved into round 2.
    await expect(page.locator('.wk-activity-stage')).toHaveAttribute('data-resting', 'true');
    await expect(page.locator('[data-phase="asleep"]')).toBeVisible();
  });
});

import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import activity from '../../src/features/computer-skills/activities/press-and-hold/activity.ts';
import { BLOOM_PAUSE_MS, generateLevel } from '../../src/features/computer-skills/activities/press-and-hold/level.ts';
import { strings } from '../../src/features/computer-skills/activities/press-and-hold/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import {
  centerOf,
  expectInstructionSpoken,
  forEachBand,
  kitTime,
  openActivity,
  saveBandScreenshot,
} from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';

const SEED = 20_261_202;
let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('keeps growth when released early and blooms when held full time', async () => {
    launched = await openActivity({
      activity: activity.id,
      band,
      seed: SEED,
      difficulty: 1,
      pinClockAt: Date.UTC(2026, 10, 14, 10),
    });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), 1, band);
    await expectInstructionSpoken(page, strings.instruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    const can = await centerOf(page, '.hold-can');
    await page.mouse.move(can.x, can.y);
    await page.mouse.down();
    await kitTime(page).stepFrames(10);
    // The screen shows the growth in its next render, a moment after the frames run.
    await expect(page.locator('.hold-stage')).not.toHaveAttribute('data-growth', '0');
    const partial = Number(await page.locator('.hold-stage').getAttribute('data-growth'));
    expect(partial).toBeGreaterThan(0);
    expect(partial).toBeLessThan(100);
    await page.mouse.up();
    // Growth is kept after letting go early.
    const afterRelease = Number(await page.locator('.hold-stage').getAttribute('data-growth'));
    expect(afterRelease).toBeGreaterThanOrEqual(partial);

    await page.mouse.down();
    await kitTime(page).stepFrames(Math.ceil(level.holdMs / 16) + 10);
    await expect(page.locator('.hold-stage')).toHaveAttribute('data-bloomed', 'true');
    await page.mouse.up();
    await kitTime(page).advance(BLOOM_PAUSE_MS);
    await expect(page.locator('.wk-activity-stage')).toHaveAttribute('data-resting', 'true');
  });
});

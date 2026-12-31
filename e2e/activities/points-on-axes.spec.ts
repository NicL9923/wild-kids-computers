import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import type { Band } from '../../src/core/bands.ts';
import activity from '../../src/features/early-learning/activities/points-on-axes/activity.ts';
import { coordKey, generateLevel } from '../../src/features/early-learning/activities/points-on-axes/level.ts';
import { strings } from '../../src/features/early-learning/activities/points-on-axes/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity, saveBandScreenshot } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { expectTargetsFit, rangeOf } from '../support/reading.ts';

const SEED = 4_242;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band: Band) => {
  test('places a point on 0-based axes and finishes the round', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expect(page.locator('[data-coord]').first()).toBeVisible();
    await expectInstructionSpoken(page, strings.placeInstruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    const key = coordKey(level.target);
    await page.locator(`[data-coord="${key}"]`).click();
    await expect(page.locator(`[data-coord="${key}"]`)).toHaveAttribute('data-answer', 'true');
  });

  test('names a point in four quadrants', async () => {
    const { max } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: max });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), max, band);

    await expectInstructionSpoken(page, strings.nameInstruction);
    await saveBandScreenshot(page, band, `${activity.id}-four-quad`);
    await expectAccessible(page);

    const key = coordKey(level.target);
    await page.locator(`[data-choice="${key}"]`).click();
    await expect(page.locator(`[data-choice="${key}"]`)).toHaveAttribute('data-answer', 'true');
  });

  test('fits targets at review sizes', async () => {
    const { max } = rangeOf(activity, band);
    await expectTargetsFit(
      {
        activity,
        band,
        seed: SEED,
        difficulty: max,
        targets: ['[data-choice]'],
        ready: (page) => expect(page.locator('[data-choice]').first()).toBeVisible(),
        smallest: true,
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

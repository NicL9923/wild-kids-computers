import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import type { Band } from '../../src/core/bands.ts';
import activity from '../../src/features/early-learning/activities/story-problems/activity.ts';
import { generateLevel } from '../../src/features/early-learning/activities/story-problems/level.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { forEachBand, openActivity, saveBandScreenshot, spokenIds } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { expectTargetsFit, rangeOf } from '../support/reading.ts';

const SEED = 4_242;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band: Band) => {
  test('solves a spoken story problem with a matching setting scene', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    // Every round speaks a story specific to its setting (not generic box wording).
    await expect.poll(async () => (await spokenIds(page)).some((id) => id.startsWith('story-problems.'))).toBe(true);
    await expect(page.locator('.stp-scene-art')).toBeVisible();
    await expect(page.locator('.stp-stage')).toHaveAttribute('data-setting', level.setting);
    if (band === 'band-3-5') {
      await expect(page.locator('.stp-bar-label')).toHaveCount(0);
    }

    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    await page.locator(`[data-choice="${String(level.answer)}"]`).click();
    await expect(page.locator(`[data-choice="${String(level.answer)}"]`)).toHaveAttribute('data-answer', 'true');
  });

  test('fits the hardest round of the band at review sizes', async () => {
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

import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import activity from '../../src/features/early-learning/activities/find-the-spot/activity.ts';
import { generateLevel, spotKey } from '../../src/features/early-learning/activities/find-the-spot/level.ts';
import { strings } from '../../src/features/early-learning/activities/find-the-spot/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import {
  expectInstructionSpoken,
  forEachBand,
  openActivity,
  saveBandScreenshot,
  spokenIds,
} from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { settle } from '../support/logic.ts';
import { expectTargetsFit, rangeOf } from '../support/reading.ts';

const SEED = 4_242;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('paints each named square to reveal the picture', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expectInstructionSpoken(page, strings.paintInstruction);
    await expectAccessible(page);
    await saveBandScreenshot(page, band, activity.id);

    for (const spot of level.targets) {
      await page.locator(`[data-spot="${spotKey(spot)}"]`).click();
      await expect(page.locator(`[data-spot="${spotKey(spot)}"]`)).toHaveAttribute('data-filled', 'true');
    }
    await expect(page.locator('.wk-feedback-mark[data-kind="correct"]')).toBeVisible();
    await settle(page);
  });

  test('names the marked square from coordinate choices', async () => {
    const difficulty = 5;
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), difficulty, band);

    await expectInstructionSpoken(page, strings.nameInstruction);
    await expectAccessible(page);
    await saveBandScreenshot(page, band, activity.id, 'name');

    await page.locator(`[data-choice="${spotKey(level.targetSpot)}"]`).click();
    await expect(page.locator(`[data-choice="${spotKey(level.targetSpot)}"]`)).toHaveAttribute('data-answer', 'true');
    await expect.poll(() => spokenIds(page)).toContain(strings.acrossWord.id);
  });

  test('fits targets at every review size', async () => {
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

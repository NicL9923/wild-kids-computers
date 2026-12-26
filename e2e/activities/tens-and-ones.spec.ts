import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import activity from '../../src/features/early-learning/activities/tens-and-ones/activity.ts';
import { generateLevel } from '../../src/features/early-learning/activities/tens-and-ones/level.ts';
import { strings } from '../../src/features/early-learning/activities/tens-and-ones/strings.ts';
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
  test('@click-to-place builds the target number with tens and ones', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expectInstructionSpoken(page, strings.makeNumber);
    await expectAccessible(page);
    await saveBandScreenshot(page, band, activity.id);

    for (let i = 0; i < level.tens; i += 1) {
      await page.locator('[data-supply="ten"]').click();
      await page.locator('[data-zone="tens"]').click();
    }
    for (let i = 0; i < level.ones; i += 1) {
      await page.locator('[data-supply="one"]').click();
      await page.locator('[data-zone="ones"]').click();
    }
    await expect(page.locator('[data-total]')).toHaveAttribute('data-total', String(level.target));
    await page.locator('[data-action="check"]').click();
    await expect(page.locator('.wk-feedback-mark[data-kind="correct"]')).toBeVisible();
    await settle(page);
  });

  test('trades ten ones for one ten and picks the answer', async () => {
    const difficulty = 5;
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), difficulty, band);

    await expectInstructionSpoken(page, strings.tradeThenTotal);
    await expectAccessible(page);
    await saveBandScreenshot(page, band, activity.id, 'trade');

    await page.locator('[data-action="trade"]').click();
    await expect(page.locator('[data-tens]')).toHaveAttribute('data-tens', String(level.tens));
    await expect(page.locator('[data-ones]')).toHaveAttribute('data-ones', String(level.ones));
    await page.locator(`[data-choice="${String(level.answer)}"]`).click();
    await expect(page.locator(`[data-choice="${String(level.answer)}"]`)).toHaveAttribute('data-answer', 'true');
    await expect.poll(() => spokenIds(page)).toContain(strings.equalsWord.id);
  });

  test('fits the controls at every review size', async () => {
    const { min } = rangeOf(activity, band);
    await expectTargetsFit(
      {
        activity,
        band,
        seed: SEED,
        difficulty: min,
        targets: ['[data-supply]', '[data-action="check"]'],
        ready: (page) => expect(page.locator('[data-supply="ten"]')).toBeVisible(),
        smallest: true,
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

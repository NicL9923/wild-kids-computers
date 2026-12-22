import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import type { Band } from '../../src/core/bands.ts';
import activity from '../../src/features/early-learning/activities/big-sums/activity.ts';
import { columnsOf, generateLevel } from '../../src/features/early-learning/activities/big-sums/level.ts';
import { strings } from '../../src/features/early-learning/activities/big-sums/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import {
  expectInstructionSpoken,
  forEachBand,
  openActivity,
  saveBandScreenshot,
  spokenIds,
} from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { expectTargetsFit, rangeOf, tabTo } from '../support/reading.ts';

const SEED = 4_242;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band: Band) => {
  test('writes the answer column by column with the number keys', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expectInstructionSpoken(page, strings.startOnes);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);
    for (const column of columnsOf(level)) await page.keyboard.press(String(column.digit));
    await expect(page.locator('.wk-activity-stage')).toHaveAttribute('data-resting', 'true');
  });

  test('explains a column after two wrong digits', async () => {
    const { max } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: max });
    const { page } = launched;
    const [ones] = columnsOf(generateLevel(roundSeed(SEED, 0), max, band));
    const wrong = [0, 1, 2].filter((digit) => digit !== ones?.digit).slice(0, 2);
    for (const digit of wrong) await page.locator(`[data-digit="${String(digit)}"]`).click();
    await expect.poll(() => spokenIds(page)).toContain(strings.ones.id);
    await saveBandScreenshot(page, band, activity.id, 'help');
    await expectAccessible(page);
    await tabTo(page, `[data-digit="${String(ones?.digit)}"]`);
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-column="0"]')).toHaveAttribute('data-filled', 'true');
  });

  test('fits three digits at both review sizes and the smallest window', async () => {
    const { max } = rangeOf(activity, band);
    await expectTargetsFit(
      {
        activity,
        band,
        seed: SEED,
        difficulty: max,
        targets: ['[data-digit]'],
        ready: (page) => expect(page.locator('[data-digit]')).toHaveCount(10),
        smallest: true,
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

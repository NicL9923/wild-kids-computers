import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import type { Band } from '../../src/core/bands.ts';
import activity from '../../src/features/early-learning/activities/decimals-on-the-line/activity.ts';
import { generateLevel } from '../../src/features/early-learning/activities/decimals-on-the-line/level.ts';
import { strings } from '../../src/features/early-learning/activities/decimals-on-the-line/strings.ts';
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
  test('names the number at the arrow', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expectInstructionSpoken(page, strings.atArrow);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);
    await page.locator(`[data-choice="${String(level.answer)}"]`).click();
    await expect(page.locator(`[data-choice="${String(level.answer)}"]`)).toHaveAttribute('data-answer', 'true');
    await expect.poll(() => spokenIds(page)).toContain(strings.point.id);
  });

  test('places a number of hundredths with the keyboard', async () => {
    const difficulty = 5;
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), difficulty, band);

    await expectInstructionSpoken(page, strings.clickMark);
    await saveBandScreenshot(page, band, activity.id, 'place');
    await expectAccessible(page);
    await tabTo(page, `.line-spot[data-mark="${String(level.target)}"]`);
    await page.keyboard.press('Enter');
    await expect(page.locator(`.line-spot[data-mark="${String(level.target)}"]`)).toHaveAttribute(
      'data-answer',
      'true',
    );
  });

  test('fits the marks at both review sizes and the smallest window', async () => {
    await expectTargetsFit(
      {
        activity,
        band,
        seed: SEED,
        difficulty: 5,
        targets: ['.line-spot'],
        ready: (page) => expect(page.locator('.line-spot')).toHaveCount(9),
        smallest: true,
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

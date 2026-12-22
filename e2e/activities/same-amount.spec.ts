import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import type { Band } from '../../src/core/bands.ts';
import activity from '../../src/features/early-learning/activities/same-amount/activity.ts';
import { generateLevel } from '../../src/features/early-learning/activities/same-amount/level.ts';
import { strings } from '../../src/features/early-learning/activities/same-amount/strings.ts';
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
  test('finds the picture with the same amount', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expectInstructionSpoken(page, strings.findPicture);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);
    await page.locator(`[data-picture="${String(level.answer)}"]`).click();
    await expect(page.locator(`[data-picture="${String(level.answer)}"]`)).toHaveAttribute('data-answer', 'true');
    await expect.poll(() => spokenIds(page)).toContain(strings.sameAs.id);
  });

  test('shows the rule after two wrong tries at the fewest parts, with the keyboard', async () => {
    const { max } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: max });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), max, band);
    const wrong = level.fractions
      .map(({ numerator, denominator }) => `${String(numerator)}/${String(denominator)}`)
      .filter((key) => key !== level.answer)
      .slice(0, 2);
    for (const key of wrong) await page.locator(`[data-choice="${key}"]`).click();
    await expect.poll(() => spokenIds(page)).toContain(strings.divide.id);
    await saveBandScreenshot(page, band, activity.id, 'help');
    await expectAccessible(page);
    await tabTo(page, `[data-choice="${String(level.answer)}"]`);
    await page.keyboard.press('Enter');
    await expect(page.locator(`[data-choice="${String(level.answer)}"]`)).toHaveAttribute('data-answer', 'true');
  });

  test('fits the picture choices at both review sizes and the smallest window', async () => {
    const { min } = rangeOf(activity, band);
    await expectTargetsFit(
      {
        activity,
        band,
        seed: SEED,
        difficulty: min,
        targets: ['[data-picture]'],
        ready: (page) => expect(page.locator('[data-picture]')).toHaveCount(3),
        smallest: true,
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

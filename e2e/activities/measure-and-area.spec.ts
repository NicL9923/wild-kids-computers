import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import type { Band } from '../../src/core/bands.ts';
import activity from '../../src/features/early-learning/activities/measure-and-area/activity.ts';
import { generateLevel } from '../../src/features/early-learning/activities/measure-and-area/level.ts';
import { strings } from '../../src/features/early-learning/activities/measure-and-area/strings.ts';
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
  test('measures length or area and finishes the round', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    const expectedSpeech = level.mode === 'units' ? strings.unitsInstruction.id : strings.rulerOffsetInstruction.id;
    await expect.poll(() => spokenIds(page)).toContain(expectedSpeech);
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

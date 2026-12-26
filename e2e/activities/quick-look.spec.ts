import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import activity from '../../src/features/early-learning/activities/quick-look/activity.ts';
import { generateLevel } from '../../src/features/early-learning/activities/quick-look/level.ts';
import { strings } from '../../src/features/early-learning/activities/quick-look/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import {
  expectInstructionSpoken,
  forEachBand,
  openActivity,
  saveBandScreenshot,
  spokenIds,
} from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { expectTargetsFit, rangeOf } from '../support/reading.ts';

const SEED = 4_242;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('covers on press, allows looking again as often as wanted, and accepts the answer', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expectInstructionSpoken(page, strings.instruction);
    await expectAccessible(page);
    await saveBandScreenshot(page, band, activity.id);

    // Child presses to cover the dots. No auto-hide timer runs.
    await page.locator('[data-action="cover"]').click();
    await expect(page.locator('.ql-stage')).toHaveAttribute('data-covered', 'true');
    await expect.poll(() => spokenIds(page)).toContain(strings.howMany.id);
    await saveBandScreenshot(page, band, activity.id, 'covered');

    // Child can look again and re-cover as often as they like.
    await page.locator('[data-action="peek"]').click();
    await expect(page.locator('.ql-stage')).toHaveAttribute('data-covered', 'false');
    await page.locator('[data-action="cover"]').click();
    await expect(page.locator('.ql-stage')).toHaveAttribute('data-covered', 'true');

    await page.locator(`[data-choice="${String(level.answer)}"]`).click();
    await expect(page.locator(`[data-choice="${String(level.answer)}"]`)).toHaveAttribute('data-answer', 'true');
  });

  test('fits targets at every review size', async () => {
    const { max } = rangeOf(activity, band);
    await expectTargetsFit(
      {
        activity,
        band,
        seed: SEED,
        difficulty: max,
        targets: ['[data-choice]', '[data-action="cover"]'],
        ready: (page) => expect(page.locator('[data-choice]').first()).toBeVisible(),
        smallest: true,
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

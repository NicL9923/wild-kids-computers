import { expect, test, type Page } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { feedback, numberHandle } from '../../src/core/strings/shared/index.ts';
import activity from '../../src/features/early-learning/activities/count-to-twenty/activity.ts';
import {
  generateLevel,
  type CountToTwentyLevel,
} from '../../src/features/early-learning/activities/count-to-twenty/level.ts';
import { strings } from '../../src/features/early-learning/activities/count-to-twenty/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import {
  expectInstructionSpoken,
  forEachBand,
  openActivity,
  saveBandScreenshot,
  secondLevel,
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

async function expectRoundShows(page: Page, level: CountToTwentyLevel): Promise<void> {
  await expect(page.locator('[data-missing="true"]')).toHaveCount(1);
  await expect(page.locator('[data-stone]')).toHaveCount(level.track.length - 1);
  await expect(page.locator('[data-choice]')).toHaveText(level.choices.map(String));
}

forEachBand(activity.bands, (band) => {
  test('counts along, sets a wrong number aside, and fills the missing number on the track', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);
    const next = secondLevel(activity, SEED, min, band);

    await expectRoundShows(page, level);
    await expectInstructionSpoken(page, level.direction === 'up' ? strings.instruction : strings.instructionDown);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    await page.locator('[data-action="count-along"]').click();
    const shownNumber = level.track.find((_value, index) => index !== level.missingIndex);
    if (shownNumber !== undefined) {
      await expect.poll(() => spokenIds(page)).toContain(numberHandle(shownNumber).id);
    }

    const wrong = level.choices.find((value) => value !== level.answer);
    if (wrong === undefined) throw new Error('A round always offers a wrong number');
    await page.locator(`[data-choice="${String(wrong)}"]`).click();
    await expect(page.locator(`[data-choice="${String(wrong)}"]`)).toHaveAttribute('data-tried', 'true');

    await page.locator(`[data-choice="${String(level.answer)}"]`).click();
    await expect(page.locator(`[data-choice="${String(level.answer)}"]`)).toHaveAttribute('data-answer', 'true');
    await expect(page.locator('.wk-feedback-mark[data-kind="correct"]')).toBeVisible();
    await expect.poll(() => spokenIds(page)).toContain(feedback.thatsIt.id);
    await expectRoundShows(page, next);
  });

  test('can be played with the keyboard alone', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED + 1, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED + 1, 0), min, band);
    await expectRoundShows(page, level);
    await tabTo(page, `[data-choice="${String(level.answer)}"]`);
    await page.keyboard.press('Enter');
    await expect(page.locator(`[data-choice="${String(level.answer)}"]`)).toHaveAttribute('data-answer', 'true');
  });

  test('fits the hardest round of the band at every review size', async () => {
    const { max } = rangeOf(activity, band);
    const level = generateLevel(roundSeed(SEED, 0), max, band);
    await expectTargetsFit(
      {
        activity,
        band,
        seed: SEED,
        difficulty: max,
        targets: ['[data-stone]', '[data-choice]', '[data-action="count-along"]'],
        ready: (page) => expectRoundShows(page, level),
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

import { expect, test, type Page } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/early-learning/activities/read-and-hear/activity.ts';
import {
  generateLevel,
  type ReadAndHearLevel,
} from '../../src/features/early-learning/activities/read-and-hear/level.ts';
import { strings, wordHandle } from '../../src/features/early-learning/activities/read-and-hear/strings.ts';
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
import { expectTargetsFit, rangeOf } from '../support/reading.ts';

const SEED = 4_242;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

async function expectRoundShows(page: Page, level: ReadAndHearLevel): Promise<void> {
  await expect(page.locator('[data-read-word]')).toHaveText(level.answer);
  await expect(page.locator('[data-choice]')).toHaveCount(3);
}

forEachBand(activity.bands, (band) => {
  test('reads the printed word, listens to speakers, and picks the matching voice', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expectRoundShows(page, level);
    await expectInstructionSpoken(page, strings.instruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    // Listening to a speaker plays its word without counting as a miss.
    const wrong = level.speakers.find((word) => word !== level.answer);
    if (wrong === undefined) throw new Error('Expected a wrong speaker');
    await page.locator(`[data-hear="${wrong}"]`).click();
    await expect.poll(() => spokenIds(page)).toContain(wordHandle(wrong).id);
    await expect(page.locator(`[data-choice="${wrong}"]`)).toHaveAttribute('data-tried', 'false');

    await page.locator(`[data-choice="${wrong}"]`).click();
    await expect(page.locator(`[data-choice="${wrong}"]`)).toHaveAttribute('data-tried', 'true');
    await expect.poll(() => spokenIds(page)).toContain(feedback.tryAnother.id);

    await page.locator(`[data-hear="${level.answer}"]`).click();
    await page.locator(`[data-choice="${level.answer}"]`).click();
    await expect(page.locator(`[data-choice="${level.answer}"]`)).toHaveAttribute('data-answer', 'true');
    await saveBandScreenshot(page, band, `${activity.id}-answered`);
    await expectRoundShows(page, secondLevel(activity, SEED, min, band));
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
        targets: ['[data-hear]', '[data-choice]'],
        ready: (page) => expectRoundShows(page, level),
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

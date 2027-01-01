import { expect, test, type Page } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/early-learning/activities/story-order/activity.ts';
import { generateLevel, type StoryOrderLevel } from '../../src/features/early-learning/activities/story-order/level.ts';
import { WHY_ANSWER } from '../../src/features/early-learning/activities/story-order/stories.ts';
import { strings } from '../../src/features/early-learning/activities/story-order/strings.ts';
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

async function expectRoundShows(page: Page, level: StoryOrderLevel): Promise<void> {
  await expect(page.locator('[data-beat]')).toHaveCount(level.tray.length);
  await expect(page.locator('[data-story-slot]')).toHaveCount(level.beats.length);
}

forEachBand(activity.bands, (band) => {
  test('@click-to-place puts the story pictures in order and answers why when asked', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expectRoundShows(page, level);
    await expectInstructionSpoken(page, strings.instruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    for (const beat of level.tray) {
      await page.locator(`[data-beat="${String(beat)}"]`).click();
      await expect(page.locator(`[data-beat="${String(beat)}"]`)).toHaveAttribute('data-carried', 'true');
      await page.locator(`[data-story-slot="${String(beat)}"]`).click();
      await expect(
        page.locator(`[data-story-slot="${String(beat)}"] [data-placed-beat="${String(beat)}"]`),
      ).toBeVisible();
    }

    if (level.askWhy) {
      await expect(page.locator('[data-phase="why"]')).toBeVisible();
      await expectInstructionSpoken(page, strings.whyInstruction);
      await saveBandScreenshot(page, band, `${activity.id}-why`);
      await expectAccessible(page);
      await page.locator(`[data-choice="${WHY_ANSWER}"]`).click();
      await expect(page.locator(`[data-choice="${WHY_ANSWER}"]`)).toHaveAttribute('data-answer', 'true');
      await expect.poll(() => spokenIds(page)).toContain(feedback.thatsIt.id);
    } else {
      await expect.poll(() => spokenIds(page)).toContain(feedback.youDidIt.id);
    }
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
        targets: ['[data-beat]', '[data-story-slot]', '[data-action="hear-story"]'],
        ready: (page) => expectRoundShows(page, level),
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

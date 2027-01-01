import { expect, test, type Page } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/early-learning/activities/meadow-food-chain/activity.ts';
import { PREDICT_ANSWER } from '../../src/features/early-learning/activities/meadow-food-chain/chains.ts';
import {
  generateLevel,
  type FoodChainLevel,
} from '../../src/features/early-learning/activities/meadow-food-chain/level.ts';
import { strings } from '../../src/features/early-learning/activities/meadow-food-chain/strings.ts';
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

async function expectRoundShows(page: Page, level: FoodChainLevel): Promise<void> {
  // The next round waits until the reason for the last answer has been said.
  await expect(page.locator('[data-link]')).toHaveCount(level.tray.length, { timeout: 20_000 });
  await expect(page.locator('[data-chain-slot]')).toHaveCount(level.links.length);
}

forEachBand(activity.bands, (band) => {
  test('@click-to-place builds the food chain and predicts the effect of a removed link', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expectRoundShows(page, level);
    await expectInstructionSpoken(page, strings.instruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    const openLinks = level.anchorFirst ? level.links.slice(1) : level.links;
    for (const link of openLinks) {
      const slotIndex = level.links.indexOf(link);
      await page.locator(`[data-link="${link}"]`).click();
      await expect(page.locator(`[data-link="${link}"]`)).toHaveAttribute('data-carried', 'true');
      await page.locator(`[data-chain-slot="${String(slotIndex)}"]`).click();
      await expect(page.locator(`[data-chain-slot="${String(slotIndex)}"] [data-placed-link="${link}"]`)).toBeVisible();
    }

    await expect(page.locator('[data-phase="predict"]')).toBeVisible();
    await expectInstructionSpoken(page, strings.predictInstruction);
    await saveBandScreenshot(page, band, `${activity.id}-predict`);
    await expectAccessible(page);

    await page.locator(`[data-choice="${PREDICT_ANSWER}"]`).click();
    await expect(page.locator(`[data-choice="${PREDICT_ANSWER}"]`)).toHaveAttribute('data-answer', 'true');
    await expect.poll(() => spokenIds(page)).toContain(feedback.thatsIt.id);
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
        targets: ['[data-link]', '[data-chain-slot]'],
        ready: (page) => expectRoundShows(page, level),
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

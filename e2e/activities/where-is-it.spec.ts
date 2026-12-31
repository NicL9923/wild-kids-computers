import { expect, test, type Page } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/early-learning/activities/where-is-it/activity.ts';
import { generateLevel, type WhereIsItLevel } from '../../src/features/early-learning/activities/where-is-it/level.ts';
import { strings } from '../../src/features/early-learning/activities/where-is-it/strings.ts';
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

async function expectRoundShows(page: Page, level: WhereIsItLevel): Promise<void> {
  await expect(page.locator(`[data-critter="${level.critter}"]`)).toBeVisible();
  await expect(page.locator('[data-position]')).toHaveCount(level.spots.length);
}

forEachBand(activity.bands, (band) => {
  test('@click-to-place puts the animal in the right position around the prop', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expectRoundShows(page, level);
    await expectInstructionSpoken(page, strings.putThe);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    const wrong = level.spots.find((spot) => spot !== level.prep);
    if (wrong === undefined) throw new Error('A round always has another spot');
    await page.locator(`[data-critter="${level.critter}"]`).click();
    await expect(page.locator(`[data-critter="${level.critter}"]`)).toHaveAttribute('data-carried', 'true');
    await page.locator(`[data-position="${wrong}"]`).click();
    await expect.poll(() => spokenIds(page)).toContain(feedback.tryAnother.id);
    await expect(page.locator(`[data-critter="${level.critter}"]`)).toBeVisible();

    await page.locator(`[data-critter="${level.critter}"]`).click();
    await page.locator(`[data-position="${level.prep}"]`).click();
    await expect(page.locator(`[data-placed-at="${level.prep}"]`)).toBeVisible();
    await expect.poll(() => spokenIds(page)).toContain(feedback.thatsIt.id);
    await saveBandScreenshot(page, band, `${activity.id}-placed`);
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
        targets: ['[data-critter]', '[data-position]'],
        ready: (page) => expectRoundShows(page, level),
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

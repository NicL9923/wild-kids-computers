import { expect, test, type Page } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/early-learning/activities/word-parts/activity.ts';
import { generateLevel, type WordPartsLevel } from '../../src/features/early-learning/activities/word-parts/level.ts';
import { clueHandle, strings, wordHandle } from '../../src/features/early-learning/activities/word-parts/strings.ts';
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

async function expectRoundShows(page: Page, level: WordPartsLevel): Promise<void> {
  await expect(page.locator('[data-word]')).toHaveAttribute('data-word', level.word);
  await expect(page.locator('[data-tile]')).toHaveCount(level.tiles.length);
  await expect(page.locator('[data-base]')).toHaveText(level.base);
}

forEachBand(activity.bands, (band) => {
  test('@click-to-place clicks an affix tile and places it into the word slot', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);
    const right = level.tiles.find((tile) => tile.affix === level.affix);
    const wrong = level.tiles.find((tile) => tile.affix !== level.affix);
    if (right === undefined || wrong === undefined) throw new Error('Expected right and wrong tiles');

    await expectRoundShows(page, level);
    await expectInstructionSpoken(page, strings.instruction);
    await expect.poll(() => spokenIds(page)).toContain(clueHandle(level.word).id);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    await page.locator(`[data-tile="${wrong.id}"]`).click();
    await page.locator('[data-box="0"]').click();
    await expect.poll(() => spokenIds(page)).toContain(feedback.tryAnother.id);
    await expect(page.locator('[data-box="0"]')).toHaveAttribute('data-filled', 'false');

    await page.locator(`[data-tile="${right.id}"]`).click();
    await expect(page.locator(`[data-tile="${right.id}"]`)).toHaveAttribute('data-carried', 'true');
    await page.locator('[data-box="0"]').click();
    await expect(page.locator('[data-box="0"]')).toHaveText(level.affix);
    await expect.poll(() => spokenIds(page)).toContain(wordHandle(level.word).id);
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
        targets: ['[data-tile]', '[data-box="0"]'],
        ready: (page) => expectRoundShows(page, level),
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

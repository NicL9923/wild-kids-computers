import { expect, test, type Page } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { strings as emojiNames } from '../../src/core/strings/shared/emoji.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/early-learning/activities/hear-it-blend-it/activity.ts';
import {
  generateLevel,
  type HearItBlendItLevel,
} from '../../src/features/early-learning/activities/hear-it-blend-it/level.ts';
import { strings } from '../../src/features/early-learning/activities/hear-it-blend-it/strings.ts';
import { soundsOfWord } from '../../src/features/early-learning/reading/phonics.ts';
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

async function expectRoundShows(page: Page, level: HearItBlendItLevel): Promise<void> {
  await expect(page.locator('.hb-stage')).toHaveAttribute('data-answer', level.answer);
  await expect(page.locator('[data-dot]')).toHaveCount(level.soundCount);
  await expect(page.locator('[data-choice]')).toHaveCount(level.choices.length);
}

forEachBand(activity.bands, (band) => {
  test('says the sounds, blends dots, and moves on after picking the matching picture', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);
    const firstSound = soundsOfWord(emojiNames[level.answer].text)[0];

    await expectRoundShows(page, level);
    await expectInstructionSpoken(page, strings.instruction);
    if (firstSound !== undefined) {
      await expect.poll(() => spokenIds(page)).toContain(firstSound.id);
    }
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    const wrong = level.choices.find((word) => word !== level.answer);
    if (wrong === undefined) throw new Error('A round always offers a wrong picture');
    await page.locator(`[data-choice="${wrong}"]`).click();
    await expect(page.locator(`[data-choice="${wrong}"]`)).toHaveAttribute('data-tried', 'true');
    const expectedFeedback = level.choices.length === 2 ? feedback.hereItIs.id : feedback.tryAnother.id;
    await expect.poll(() => spokenIds(page)).toContain(expectedFeedback);

    await page.locator(`[data-choice="${level.answer}"]`).click();
    await expect(page.locator('.hb-dots')).toHaveAttribute('data-blended', 'true');
    await expect.poll(() => spokenIds(page)).toContain(emojiNames[level.answer].id);
    await saveBandScreenshot(page, band, `${activity.id}-answered`);
    await expectRoundShows(page, secondLevel(activity, SEED, min, band));
  });

  test('fits the hardest round of the band at every review size', async () => {
    test.setTimeout(60_000);
    const { max } = rangeOf(activity, band);
    const level = generateLevel(roundSeed(SEED, 0), max, band);
    await expectTargetsFit(
      {
        activity,
        band,
        seed: SEED,
        difficulty: max,
        targets: ['[data-choice]', '[data-control="hear"]'],
        ready: (page) => expectRoundShows(page, level),
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

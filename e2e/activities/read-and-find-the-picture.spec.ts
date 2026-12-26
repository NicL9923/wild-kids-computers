import { expect, test, type Page } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/early-learning/activities/read-and-find-the-picture/activity.ts';
import {
  generateLevel,
  sceneKey,
  type ReadAndFindThePictureLevel,
} from '../../src/features/early-learning/activities/read-and-find-the-picture/level.ts';
import {
  sceneSentenceText,
  sceneSpeech,
  strings,
} from '../../src/features/early-learning/activities/read-and-find-the-picture/strings.ts';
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

async function expectRoundShows(page: Page, level: ReadAndFindThePictureLevel): Promise<void> {
  await expect(page.locator('[data-read-sentence]')).toHaveText(sceneSentenceText(level.answer));
  await expect(page.locator('[data-choice]')).toHaveCount(level.choices.length);
}

forEachBand(activity.bands, (band) => {
  test('shows the sentence silently until asked, and picks the matching scene', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);
    const answerKey = sceneKey(level.answer);

    await expectRoundShows(page, level);
    await expectInstructionSpoken(page, strings.instruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    const wrong = level.choices.find((scene) => sceneKey(scene) !== answerKey);
    if (wrong === undefined) throw new Error('A round always offers a wrong scene');
    await page.locator(`[data-choice="${sceneKey(wrong)}"]`).click();
    await expect(page.locator(`[data-choice="${sceneKey(wrong)}"]`)).toHaveAttribute('data-tried', 'true');
    await expect.poll(() => spokenIds(page)).toContain(feedback.tryAnother.id);

    await page.locator(`[data-choice="${answerKey}"]`).click();
    await expect.poll(() => spokenIds(page)).toContain(sceneSpeech(level.answer)[1]?.id ?? '');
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
        targets: ['[data-choice]', '[data-control="hear"]'],
        ready: (page) => expectRoundShows(page, level),
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

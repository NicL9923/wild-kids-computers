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
  await expect(page.locator('.hb-stage')).toHaveAttribute('data-mode', level.mode);
  if (level.mode === 'blend') {
    await expect(page.locator('.hb-stage')).toHaveAttribute('data-answer', level.answer);
    await expect(page.locator('[data-dot]')).toHaveCount(level.soundCount);
    await expect(page.locator('[data-choice]')).toHaveCount(level.choices.length);
  } else if (level.mode === 'syllables') {
    await expect(page.locator('.hb-stage')).toHaveAttribute('data-word', level.word);
    await expect(page.locator('[data-action="tap"]')).toBeVisible();
  } else {
    await expect(page.locator('.hb-stage')).toHaveAttribute('data-answer', level.answer);
    await expect(page.locator('[data-choice]')).toHaveCount(level.choices.length);
  }
}

forEachBand(activity.bands, (band) => {
  test('says the sounds, blends dots, and moves on after picking the matching picture', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);
    if (level.mode !== 'blend') throw new Error('Expected blend mode at band min');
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

test('taps once per syllable beat at difficulty 3 and swaps one sound at difficulty 4', async () => {
  launched = await openActivity({ activity: activity.id, band: 'band-3-5', seed: SEED, difficulty: 3 });
  const { page } = launched;
  const sylLevel = generateLevel(roundSeed(SEED, 0), 3, 'band-3-5');
  if (sylLevel.mode !== 'syllables') throw new Error('Expected syllables at level 3');
  await expectRoundShows(page, sylLevel);
  await expectInstructionSpoken(page, strings.syllableInstruction);
  await saveBandScreenshot(page, 'band-3-5', `${activity.id}-syllables`);
  await expectAccessible(page);
  for (let i = 0; i < sylLevel.syllables; i += 1) {
    await page.locator('[data-action="tap"]').click();
  }
  await page.locator('[data-action="check"]').click();
  await expect(page.locator('.hb-stage')).toHaveAttribute('data-done', 'true');
  await launched.close();
  launched = undefined;

  launched = await openActivity({ activity: activity.id, band: 'band-3-5', seed: SEED, difficulty: 4 });
  const swapPage = launched.page;
  const swapLevel = generateLevel(roundSeed(SEED, 0), 4, 'band-3-5');
  if (swapLevel.mode !== 'swap') throw new Error('Expected swap at level 4');
  await expectRoundShows(swapPage, swapLevel);
  await expectInstructionSpoken(swapPage, strings.swapInstruction);
  await saveBandScreenshot(swapPage, 'band-3-5', `${activity.id}-swap`);
  await expectAccessible(swapPage);
  await swapPage.locator(`[data-choice="${swapLevel.answer}"]`).click();
  await expect(swapPage.locator(`[data-choice="${swapLevel.answer}"]`)).toHaveAttribute('data-answer', 'true');
});

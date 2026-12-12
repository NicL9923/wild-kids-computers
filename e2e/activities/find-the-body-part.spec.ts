import { expect, test, type Page } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/my-body/activities/find-the-body-part/activity.ts';
import { generateLevel } from '../../src/features/my-body/activities/find-the-body-part/level.ts';
import { prompts } from '../../src/features/my-body/activities/find-the-body-part/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import {
  expectInstructionSpoken,
  forEachBand,
  openActivity,
  saveBandScreenshot,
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

const choice = (page: Page, id: string) => page.locator(`[data-choice="${id}"]`);

forEachBand(activity.bands, (band) => {
  test('taps the named body part, and a different part steps back', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);
    const next = generateLevel(roundSeed(SEED, 1), min, band);
    const wrong = level.choices.find((id) => id !== level.answer);
    if (wrong === undefined) throw new Error('A round has another part');

    await expect(page.locator('[data-choice]')).toHaveCount(level.choices.length);
    await expectInstructionSpoken(page, prompts[level.answer]);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    await choice(page, wrong).click();
    await expect(choice(page, wrong)).toHaveAttribute('data-tried', 'true');
    await expect.poll(() => spokenIds(page)).toContain(feedback.tryAnother.id);

    await choice(page, level.answer).click();
    await expect(choice(page, level.answer)).toHaveAttribute('data-answer', 'true');
    await expect(page.locator('.wk-feedback-mark[data-kind="correct"]')).toBeVisible();
    await expect(page.locator('.mb-stage')).toHaveAttribute('data-answer', next.answer);
  });

  test('can be played with the keyboard alone', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED + 1, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED + 1, 0), min, band);
    await tabTo(page, `[data-choice="${level.answer}"]`);
    await page.keyboard.press('Enter');
    await expect(choice(page, level.answer)).toHaveAttribute('data-answer', 'true');
  });

  test('fits the hardest round of the band at both review sizes', async () => {
    const { max } = rangeOf(activity, band);
    const level = generateLevel(roundSeed(SEED, 0), max, band);
    await expectTargetsFit(
      {
        activity,
        band,
        seed: SEED,
        difficulty: max,
        targets: ['[data-choice]'],
        ready: async (page) => {
          await expect(page.locator('[data-choice]')).toHaveCount(level.choices.length);
        },
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

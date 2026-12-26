import { expect, test, type Page } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/early-learning/activities/big-and-little-letters/activity.ts';
import {
  generateLevel,
  type BigAndLittleLettersLevel,
} from '../../src/features/early-learning/activities/big-and-little-letters/level.ts';
import { strings } from '../../src/features/early-learning/activities/big-and-little-letters/strings.ts';
import { letterName, shown } from '../../src/features/early-learning/reading/alphabet.ts';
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

async function expectRoundShows(page: Page, level: BigAndLittleLettersLevel): Promise<void> {
  await expect(page.locator('[data-capital]')).toHaveAttribute('data-capital', shown(level.answer, 'upper'));
  await expect(page.locator('[data-choice]')).toHaveText(level.choices.map((letter) => shown(letter, 'lower')));
}

forEachBand(activity.bands, (band) => {
  test('shows the capital key and moves on after picking the matching lowercase letter', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expectRoundShows(page, level);
    await expectInstructionSpoken(page, strings.instruction);
    await expect.poll(() => spokenIds(page)).toContain(letterName(level.answer).id);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    const wrong = level.choices.find((letter) => letter !== level.answer);
    if (wrong === undefined) throw new Error('A round always offers a wrong letter');
    await page.locator(`[data-choice="${wrong}"]`).click();
    await expect(page.locator(`[data-choice="${wrong}"]`)).toHaveAttribute('data-tried', 'true');
    const expectedFeedback = level.choices.length === 2 ? feedback.hereItIs.id : feedback.tryAnother.id;
    await expect.poll(() => spokenIds(page)).toContain(expectedFeedback);

    await page.locator(`[data-choice="${level.answer}"]`).click();
    await expect(page.locator(`[data-choice="${level.answer}"]`)).toHaveAttribute('data-answer', 'true');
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

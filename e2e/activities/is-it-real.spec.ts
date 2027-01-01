import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/toy-desktop/lessons/is-it-real/activity.ts';
import { generateLevel, minCluesFor, verdictOf } from '../../src/features/toy-desktop/lessons/is-it-real/level.ts';
import { strings } from '../../src/features/toy-desktop/lessons/is-it-real/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity, REVIEW_SIZES, spokenIds } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { rangeOf } from '../support/reading.ts';
import { clickCenter, saveReviewScreenshot } from '../support/toyDesktop.ts';

const SEED = 4_819;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('opens a clue for every picture, picks the right answer, and ends the round', async () => {
    const { max } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: max });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), max, band);
    await expectInstructionSpoken(page, strings.instruction);
    await expect(page.locator(`[data-card="${level.cards[0] ?? ''}"]`)).toBeVisible();
    await saveReviewScreenshot(page, band, activity.id);
    await expectAccessible(page);

    for (const card of level.cards) {
      // The next picture waits until the reason for the last one has been said.
      await expect(page.locator(`[data-card="${card}"]`)).toBeVisible({ timeout: 20_000 });
      await clickCenter(page, page.locator('[data-clue="sender"]'));
      await expect(page.locator('[data-clue-text="sender"]')).toBeVisible();
      if (minCluesFor(card) > 1) {
        await clickCenter(page, page.locator('[data-clue="elsewhere"]'));
        await expect(page.locator('[data-clue-text="elsewhere"]')).toBeVisible();
      }
      await page.locator(`[data-verdict="${verdictOf(card)}"]`).click();
    }

    await expect.poll(() => spokenIds(page), { timeout: 20_000 }).toContain(feedback.youDidIt.id);
  });

  test('fits the picture, clues, and choices at both review sizes', async () => {
    const { max } = rangeOf(activity, band);
    for (const size of REVIEW_SIZES) {
      launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: max, size });
      const { page } = launched;
      for (const selector of [
        '.iir-picture',
        '[data-clue="sender"]',
        '[data-verdict="real"]',
        '[data-verdict="not-sure"]',
      ]) {
        await expect(page.locator(selector)).toBeInViewport({ ratio: 1 });
      }
      await saveReviewScreenshot(page, band, activity.id, `${String(size.width)}x${String(size.height)}`);
      await launched.close();
      launched = undefined;
    }
  });
});

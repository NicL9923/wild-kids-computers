import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/toy-desktop/lessons/pop-ups-and-tricks/activity.ts';
import { generateLevel, isHonestPopUp } from '../../src/features/toy-desktop/lessons/pop-ups-and-tricks/level.ts';
import { strings } from '../../src/features/toy-desktop/lessons/pop-ups-and-tricks/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity, REVIEW_SIZES, spokenIds } from '../support/activity.ts';
import { tabTo } from '../support/keyboard.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { rangeOf } from '../support/reading.ts';
import { clickCenter, saveReviewScreenshot } from '../support/toyDesktop.ts';

const SEED = 2_024;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('closes every pop-up and tells a grown-up, and the round ends', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);
    await expectInstructionSpoken(page, strings.instruction);
    await expect(page.locator(`[data-popup="${level.popUps[0] ?? ''}"]`)).toBeVisible();
    await saveReviewScreenshot(page, band, activity.id);
    await expectAccessible(page);

    for (const popUp of level.popUps) {
      await expect(page.locator(`[data-popup="${popUp}"]`)).toBeVisible();
      await clickCenter(page, page.locator('.pt-close'));
      await clickCenter(page, page.locator('.pt-tell'));
    }
    await expect.poll(() => spokenIds(page)).toContain(feedback.youDidIt.id);
  });

  test('a click on the trick says why, and two light up the X', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: Math.max(min, 2) });
    const { page } = launched;
    await clickCenter(page, page.locator('.pt-trick'));
    await clickCenter(page, page.locator('.pt-trick-secondary'));
    await expect.poll(() => spokenIds(page)).toContain(strings.trick.id);
    await expect(page.locator('.pt-close')).toHaveAttribute('data-highlight', 'true');
    await saveReviewScreenshot(page, band, `${activity.id}-hint`);
  });

  test('can be played with the keyboard alone', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED + 1, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED + 1, 0), min, band);
    for (const popUp of level.popUps) {
      await expect(page.locator(`[data-popup="${popUp}"]`)).toBeVisible();
      await tabTo(page, page.locator('.pt-close'));
      await page.keyboard.press('Enter');
      await tabTo(page, page.locator('.pt-tell'));
      await page.keyboard.press('Enter');
    }
    await expect.poll(() => spokenIds(page)).toContain(feedback.youDidIt.id);
  });

  test('fits the whole pop-up at both review sizes', async () => {
    const { max } = rangeOf(activity, band);
    const level = generateLevel(roundSeed(SEED, 0), max, band);
    const first = level.popUps[0];
    for (const size of REVIEW_SIZES) {
      launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: max, size });
      const { page } = launched;
      const selectors =
        first === 'save-note'
          ? ['[data-answer="save"]', '[data-answer="dont-save"]', '.pt-tell']
          : first !== undefined && isHonestPopUp(first)
            ? ['.pt-close', '.pt-tell']
            : ['.pt-close', '.pt-trick', '.pt-trick-secondary', '.pt-tell'];
      for (const selector of selectors) {
        await expect(page.locator(selector)).toBeInViewport({ ratio: 1 });
      }
      await saveReviewScreenshot(page, band, activity.id, `${String(size.width)}x${String(size.height)}`);
      await launched.close();
      launched = undefined;
    }
  });
});

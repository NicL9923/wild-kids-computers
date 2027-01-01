import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/toy-desktop/lessons/mine-yours-ask-first/activity.ts';
import { generateLevel, kindOf } from '../../src/features/toy-desktop/lessons/mine-yours-ask-first/level.ts';
import { strings } from '../../src/features/toy-desktop/lessons/mine-yours-ask-first/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity, REVIEW_SIZES, spokenIds } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { rangeOf } from '../support/reading.ts';
import { clickCenter, saveReviewScreenshot } from '../support/toyDesktop.ts';

const SEED = 5_219;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('sorts every picture safely, shows sent copy stays for ages 9 to 12, and ends the round', async () => {
    const { max } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: max });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), max, band);
    await expectInstructionSpoken(page, strings.instruction);
    await expect(page.locator(`[data-card="${level.cards[0] ?? ''}"]`)).toBeVisible();
    await saveReviewScreenshot(page, band, activity.id);
    await expectAccessible(page);

    for (const card of level.cards) {
      await expect(page.locator(`[data-card="${card}"]`)).toBeVisible({ timeout: 10_000 });
      await clickCenter(page, page.locator(`[data-choice="${kindOf(card)}"]`));
    }

    if (level.showCopyStep) {
      await expect(page.locator('[data-phase="send"]')).toBeVisible();
      await clickCenter(page, page.locator('[data-copy-action="send"]'));
      await expect(page.locator('[data-phase="delete"]')).toBeVisible();
      await clickCenter(page, page.locator('[data-copy-action="delete"]'));
      await expect(page.locator('[data-phase="done-copy"]')).toBeVisible();
      await expect(page.locator('[data-screen="theirs"] .mya-copy-picture')).toBeVisible();
      await expect(page.locator('[data-screen="yours"] .mya-empty')).toBeVisible();
      await saveReviewScreenshot(page, band, `${activity.id}-copy`);
      await expectAccessible(page);
      await clickCenter(page, page.locator('[data-copy-action="done"]'));
    }

    await expect.poll(() => spokenIds(page)).toContain(feedback.youDidIt.id);
  });

  test('fits the card and every choice at both review sizes', async () => {
    const { max } = rangeOf(activity, band);
    for (const size of REVIEW_SIZES) {
      launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: max, size });
      const { page } = launched;
      for (const selector of ['.sl-words', '[data-choice="share"]', '[data-choice="ask"]', '[data-choice="keep"]']) {
        await expect(page.locator(selector)).toBeInViewport({ ratio: 1 });
      }
      await saveReviewScreenshot(page, band, activity.id, `${String(size.width)}x${String(size.height)}`);
      await launched.close();
      launched = undefined;
    }
  });
});

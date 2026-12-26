import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/toy-desktop/lessons/messages-and-strangers/activity.ts';
import {
  CHOICES,
  generateLevel,
  isSafe,
  type Choice,
  type MessageId,
} from '../../src/features/toy-desktop/lessons/messages-and-strangers/level.ts';
import { strings } from '../../src/features/toy-desktop/lessons/messages-and-strangers/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity, REVIEW_SIZES, spokenIds } from '../support/activity.ts';
import { tabTo } from '../support/keyboard.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { rangeOf } from '../support/reading.ts';
import { clickCenter, saveReviewScreenshot } from '../support/toyDesktop.ts';

const SEED = 3_111;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

function choiceFor(id: MessageId, safe: boolean): Choice {
  const found = CHOICES.find((choice) => isSafe(id, choice) === safe);
  if (found === undefined) throw new Error(`no ${safe ? 'safe' : 'unsafe'} choice for ${id}`);
  return found;
}

forEachBand(activity.bands, (band) => {
  test('sorts every message safely, and the round ends', async () => {
    const { max } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: max });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), max, band);
    await expectInstructionSpoken(page, strings.instruction);
    await expect(page.locator(`[data-message="${level.messages[0] ?? ''}"]`)).toBeVisible();
    await saveReviewScreenshot(page, band, activity.id);
    await expectAccessible(page);

    for (const id of level.messages) {
      await expect(page.locator(`[data-message="${id}"]`)).toBeVisible();
      await clickCenter(page, page.locator(`[data-choice="${choiceFor(id, true)}"]`));
    }
    await expect.poll(() => spokenIds(page)).toContain(feedback.youDidIt.id);
  });

  test('an unsafe choice stays on the message, and two light up a safe one', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const messages = generateLevel(roundSeed(SEED, 0), min, band).messages;
    const unsafeIndex = messages.findIndex((each) => CHOICES.some((choice) => !isSafe(each, choice)));
    if (unsafeIndex < 0) throw new Error('No message with an unsafe choice');
    for (let i = 0; i < unsafeIndex; i += 1) {
      const prior = messages[i];
      if (prior === undefined) continue;
      await expect(page.locator(`[data-message="${prior}"]`)).toBeVisible();
      await clickCenter(page, page.locator(`[data-choice="${choiceFor(prior, true)}"]`));
    }
    const id = messages[unsafeIndex];
    if (id === undefined) throw new Error('No message');
    const unsafe = page.locator(`[data-choice="${choiceFor(id, false)}"]`);
    await expect(page.locator(`[data-message="${id}"]`)).toBeVisible();
    await clickCenter(page, unsafe);
    await clickCenter(page, unsafe);
    await expect(page.locator(`[data-message="${id}"]`)).toBeVisible();
    await expect(page.locator('[data-choice][data-highlight="true"]')).toHaveCount(1);
    await saveReviewScreenshot(page, band, `${activity.id}-hint`);
  });

  test('can be played with the keyboard alone', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED + 1, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED + 1, 0), min, band);
    for (const id of level.messages) {
      await expect(page.locator(`[data-message="${id}"]`)).toBeVisible();
      await tabTo(page, page.locator(`[data-choice="${choiceFor(id, true)}"]`));
      await page.keyboard.press('Enter');
    }
    await expect.poll(() => spokenIds(page)).toContain(feedback.youDidIt.id);
  });

  test('fits the message and every choice at both review sizes', async () => {
    const { max } = rangeOf(activity, band);
    for (const size of REVIEW_SIZES) {
      launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: max, size });
      const { page } = launched;
      for (const selector of ['.sl-words', '[data-choice="answer"]', '[data-choice="show"]']) {
        await expect(page.locator(selector)).toBeInViewport({ ratio: 1 });
      }
      await saveReviewScreenshot(page, band, activity.id, `${String(size.width)}x${String(size.height)}`);
      await launched.close();
      launched = undefined;
    }
  });
});

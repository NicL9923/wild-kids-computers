import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import activity from '../../src/features/toy-desktop/lessons/in-and-out/activity.ts';
import { generateLevel } from '../../src/features/toy-desktop/lessons/in-and-out/level.ts';
import { strings } from '../../src/features/toy-desktop/lessons/in-and-out/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { rangeOf } from '../support/reading.ts';
import { clickCenter, saveReviewScreenshot } from '../support/toyDesktop.ts';

const SEED = 7_331;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('@click-to-place answers the warm-up and sorts every part including touch screen', async () => {
    const { max } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: max });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), max, band);
    const warmupPrompt =
      level.warmup.kind === 'song'
        ? strings.warmupSong
        : level.warmup.kind === 'print'
          ? strings.warmupPrint
          : strings.instruction;
    await expectInstructionSpoken(page, warmupPrompt);
    await saveReviewScreenshot(page, band, activity.id);
    await expectAccessible(page);

    await clickCenter(page, page.locator(`[data-warmup-choice="${level.warmup.answer}"]`));
    await expect(page.locator('[data-io-bin="in"]')).toBeVisible();
    await expect(page.locator('[data-io-bin="both"]')).toBeVisible();
    await saveReviewScreenshot(page, band, `${activity.id}-sort`);

    for (const card of level.cards) {
      await expect(page.locator(`[data-io-card="${card.id}"]`)).toBeVisible();
      await clickCenter(page, page.locator(`[data-io-card="${card.id}"]`));
      await clickCenter(page, page.locator(`[data-io-bin="${card.answer}"]`));
    }

    // Confirm every card was sorted and the shell moved into round 2.
    const next = generateLevel(roundSeed(SEED, 1), max, band);
    const nextPrompt =
      next.warmup.kind === 'song'
        ? strings.warmupSong
        : next.warmup.kind === 'print'
          ? strings.warmupPrint
          : strings.instruction;
    await expect(page.locator('.io-warmup')).toBeVisible();
    await expectInstructionSpoken(page, nextPrompt);
  });
});

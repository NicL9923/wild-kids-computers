import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import activity from '../../src/features/toy-desktop/lessons/pause-and-choose/activity.ts';
import { generateLevel } from '../../src/features/toy-desktop/lessons/pause-and-choose/level.ts';
import { strings } from '../../src/features/toy-desktop/lessons/pause-and-choose/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity, REVIEW_SIZES, spokenIds } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { rangeOf } from '../support/reading.ts';
import { clickCenter, saveReviewScreenshot } from '../support/toyDesktop.ts';

const SEED = 8_202;
let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('spots the design pull, switches it off in Settings, and completes the round', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expectInstructionSpoken(page, level.activePulls.length > 1 ? strings.instructionTwo : strings.instruction);
    await expect(page.locator('.pac-window')).toBeInViewport({ ratio: 1 });
    await expect(page.locator(`[data-clip-scene="${level.clip.id}"]`)).toBeVisible();
    await saveReviewScreenshot(page, band, activity.id);
    await expectAccessible(page);

    for (const pull of level.activePulls) {
      await clickCenter(page, page.locator(`[data-pull="${pull}"]`));
    }
    await expect(page.locator('.pac-stage')).toHaveAttribute('data-phase', 'switch');
    await expect(page.locator('.wk-feedback-mark')).toHaveCount(0);

    await clickCenter(page, page.locator('[data-action="open-settings"]'));
    await expect(page.locator('[data-testid="pac-settings"]')).toBeVisible();
    await expect(page.locator('.wk-feedback-mark')).toHaveCount(0);
    await saveReviewScreenshot(page, band, `${activity.id}-settings`);
    await expectAccessible(page);

    for (const pull of level.activePulls) {
      await clickCenter(page, page.locator(`[data-setting="${pull}"]`));
    }

    if (level.askReflect) {
      await expect(page.locator('[data-testid="pac-reflect"]')).toBeVisible();
      await clickCenter(page, page.locator('[data-reflect-choice="right"]'));
    }

    await expect(page.locator('[data-testid="pac-calm-banner"]')).toBeVisible();
    await expect.poll(() => spokenIds(page)).toContain(strings.calmBanner.id);
    await expect(page.locator('.pac-stage')).toHaveAttribute('data-resting', 'true');
  });

  test('fits at both review sizes', async () => {
    const { max } = rangeOf(activity, band);
    for (const size of REVIEW_SIZES) {
      launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: max, size });
      const { page } = launched;
      await expect(page.locator('.pac-window')).toBeInViewport({ ratio: 1 });
      await saveReviewScreenshot(page, band, activity.id, `${String(size.width)}x${String(size.height)}`);
      await launched.close();
      launched = undefined;
    }
  });
});

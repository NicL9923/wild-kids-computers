import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import activity from '../../src/features/toy-desktop/lessons/pause-and-choose/activity.ts';
import { generateLevel, type DesignPullId } from '../../src/features/toy-desktop/lessons/pause-and-choose/level.ts';
import { strings } from '../../src/features/toy-desktop/lessons/pause-and-choose/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity, REVIEW_SIZES, spokenIds } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { rangeOf } from '../support/reading.ts';
import { clickCenter, saveReviewScreenshot } from '../support/toyDesktop.ts';

const WHY_BY_PULL: Readonly<Record<DesignPullId, string>> = {
  autoplay: strings.whyAutoplay.id,
  endless: strings.whyEndless.id,
  alert: strings.whyAlert.id,
  'giant-next': strings.whyGiantNext.id,
};

const SEED = 8_202;
let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('spots the design pull, speaks why it pulls attention, switches it off in Settings, and completes the round', async () => {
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
      await expect.poll(() => spokenIds(page)).toContain(WHY_BY_PULL[pull]);
    }
    // The round moves on only once the reason has been said, and its clip is longer than the usual wait.
    await expect(page.locator('.pac-stage')).toHaveAttribute('data-phase', 'switch', { timeout: 15_000 });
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

test('keeps header icon inside bar and controls reachable at largest text size (band-6-8, 1280x800)', async () => {
  launched = await openActivity({
    activity: activity.id,
    band: 'band-6-8',
    seed: SEED,
    difficulty: 2,
    size: { width: 1280, height: 800 },
  });
  const { page } = launched;
  await page.evaluate(() => {
    document.documentElement.setAttribute('data-text-size', 'larger');
    document.documentElement.setAttribute('data-letter-spacing', 'wider');
  });
  await expect(page.locator('.pac-window')).toBeInViewport({ ratio: 1 });

  // Header badge and buttons must stay inside the title bar.
  const headerFit = await page.evaluate(() => {
    const bar = document.querySelector('.pac-title-bar')?.getBoundingClientRect();
    const badge = document.querySelector('.pac-app-badge')?.getBoundingClientRect();
    const settings = document.querySelector('.pac-settings-btn')?.getBoundingClientRect();
    if (!bar || !badge || !settings) return null;
    return {
      badgeInside:
        badge.top >= bar.top - 1 &&
        badge.bottom <= bar.bottom + 1 &&
        badge.left >= bar.left - 1 &&
        badge.right <= bar.right + 1,
      settingsInside: settings.top >= bar.top - 1 && settings.bottom <= bar.bottom + 1,
    };
  });
  expect(headerFit).toEqual({ badgeInside: true, settingsInside: true });

  // Pause and Volume controls must sit fully inside the video frame and viewport without clipping.
  const pause = page.locator('[data-helpful="pause"]');
  const volume = page.locator('[data-helpful="volume"]');
  await expect(pause).toBeInViewport({ ratio: 1 });
  await expect(volume).toBeInViewport({ ratio: 1 });
  const controlsFit = await page.evaluate(() => {
    const frame = document.querySelector('.pac-video-frame')?.getBoundingClientRect();
    const p = document.querySelector('[data-helpful="pause"]')?.getBoundingClientRect();
    const v = document.querySelector('[data-helpful="volume"]')?.getBoundingClientRect();
    if (!frame || !p || !v) return null;
    return {
      pauseInsideFrame: p.bottom <= frame.bottom + 1 && p.right <= frame.right + 1,
      volumeInsideFrame: v.bottom <= frame.bottom + 1 && v.right <= frame.right + 1,
    };
  });
  expect(controlsFit).toEqual({ pauseInsideFrame: true, volumeInsideFrame: true });
  await saveReviewScreenshot(page, 'band-6-8', `${activity.id}-largest-text`, '1280x800');
});

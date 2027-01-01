import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import activity from '../../src/features/toy-desktop/lessons/how-a-message-travels/activity.ts';
import { generateLevel } from '../../src/features/toy-desktop/lessons/how-a-message-travels/level.ts';
import { strings } from '../../src/features/toy-desktop/lessons/how-a-message-travels/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity, REVIEW_SIZES, spokenIds } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { clickCenter, saveReviewScreenshot } from '../support/toyDesktop.ts';

const SEED = 9_303;
let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('@click-to-place splits a picture, routes packets across paths, resends a dropped packet, and rebuilds it', async () => {
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: 5 });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), 5, band);
    const openRoutes = level.routes.filter((r) => !r.blocked);

    await expectInstructionSpoken(page, strings.instruction);
    await expect(page.locator('.hmt-window')).toBeInViewport({ ratio: 1 });
    await saveReviewScreenshot(page, band, activity.id);
    await expectAccessible(page);

    await clickCenter(page, page.locator('[data-action="split-packets"]'));
    await expect(page.locator('.hmt-stage')).toHaveAttribute('data-phase', 'send');
    await expect(page.locator('.wk-feedback-mark')).toHaveCount(0);
    await expect(page.locator('[data-testid="hmt-network-svg"]')).toBeVisible();
    await expect(page.locator('[data-testid="hmt-sender"]')).toBeVisible();
    await expect(page.locator('[data-testid="hmt-receiver"]')).toBeVisible();
    await saveReviewScreenshot(page, band, `${activity.id}-send`);

    for (let idx = 0; idx < level.packets.length; idx += 1) {
      const route = openRoutes[idx % openRoutes.length];
      if (route === undefined) throw new Error('Expected open route.');
      await clickCenter(page, page.locator(`[data-route="${route.id}"]`));
    }

    if (level.dropPacketNum !== null) {
      await expect(page.locator('[data-testid="hmt-lost-banner"]')).toBeVisible();
      await clickCenter(page, page.locator('[data-action="resend-missing"]'));
    }

    await expect(page.locator('.hmt-stage')).toHaveAttribute('data-phase', 'rebuild');
    await expect(page.locator('.wk-feedback-mark')).toHaveCount(0);
    await saveReviewScreenshot(page, band, `${activity.id}-rebuild`);
    await expectAccessible(page);

    for (const packet of level.packets) {
      await clickCenter(page, page.locator(`[data-packet="${String(packet.num)}"]`));
      await clickCenter(page, page.locator(`[data-slot="${String(packet.num)}"]`));
      await expect(page.locator(`[data-slot="${String(packet.num)}"]`)).toHaveAttribute('data-filled', 'true');
    }

    await expect.poll(() => spokenIds(page)).toContain(strings.rebuiltSuccess.id);
    await expect(page.locator('.hmt-stage')).toHaveAttribute('data-resting', 'true');
  });

  test('fits at both review sizes', async () => {
    for (const size of REVIEW_SIZES) {
      launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: 1, size });
      const { page } = launched;
      await expect(page.locator('.hmt-window')).toBeInViewport({ ratio: 1 });
      await saveReviewScreenshot(page, band, activity.id, `${String(size.width)}x${String(size.height)}`);
      await launched.close();
      launched = undefined;
    }
  });
});

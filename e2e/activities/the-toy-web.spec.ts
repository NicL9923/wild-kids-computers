import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/toy-desktop/lessons/the-toy-web/activity.ts';
import { generateLevel } from '../../src/features/toy-desktop/lessons/the-toy-web/level.ts';
import { strings } from '../../src/features/toy-desktop/lessons/the-toy-web/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity, REVIEW_SIZES, spokenIds } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { clickCenter, desktopIcon, saveReviewScreenshot } from '../support/toyDesktop.ts';

const SEED = 6_113;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('completes a round on the toy web with real input', async () => {
    const difficulty = band === 'band-6-8' ? 2 : 4;
    let seed = SEED;
    while (
      generateLevel(roundSeed(seed, 0), difficulty, band).mode !== (band === 'band-6-8' ? 'link-back' : 'search')
    ) {
      seed += 1;
    }
    const level = generateLevel(roundSeed(seed, 0), difficulty, band);
    launched = await openActivity({ activity: activity.id, band, seed, difficulty });
    const { page } = launched;
    await expect(page.locator(`[data-browser-page="${level.startPage}"]`)).toBeVisible();
    if (band === 'band-9-12' && level.topicId !== null) {
      const table = {
        frogs: strings.askFrogs,
        bees: strings.askBees,
        whales: strings.askWhales,
        penguins: strings.askPenguins,
        tadpoles: strings.askTadpoles,
        rainbows: strings.askRainbows,
      };
      await expectInstructionSpoken(page, table[level.topicId]);
    } else {
      await expect.poll(async () => (await spokenIds(page)).length).toBeGreaterThan(0);
    }
    await saveReviewScreenshot(page, band, activity.id);
    await expectAccessible(page);

    if (level.mode === 'link-back') {
      await clickCenter(page, page.locator(`[data-browser-link="${level.targetPage}"]`));
      await expect(page.locator(`[data-browser-page="${level.targetPage}"]`)).toBeVisible();
      await clickCenter(page, page.locator('[data-browser-back]'));
      await expect(page.locator(`[data-browser-page="${level.startPage}"]`)).toBeVisible();
    } else {
      const ad = page.locator('[data-result-kind="ad"]');
      await expect(ad.locator('[data-ad-badge="true"]')).toHaveText('Ad');
      await clickCenter(page, ad);
      await expect.poll(() => spokenIds(page)).toContain(strings.wrongResult.id);
      await clickCenter(page, page.locator('[data-browser-back]'));
      await clickCenter(page, page.locator(`[data-browser-result="${level.targetPage}"]`));
      await expect(page.locator(`[data-browser-page="${level.targetPage}"]`)).toBeVisible();
    }

    await expect.poll(() => spokenIds(page)).toContain(feedback.youDidIt.id);
  });

  test('fits the browser window at both review sizes', async () => {
    const difficulty = band === 'band-6-8' ? 2 : 6;
    for (const size of REVIEW_SIZES) {
      launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty, size });
      const { page } = launched;
      await expect(page.locator('.td-browser')).toBeInViewport({ ratio: 1 });
      if (difficulty === 6) {
        await expect(desktopIcon(page, 'app:file-explorer')).toBeVisible();
      }
      await saveReviewScreenshot(page, band, activity.id, `${String(size.width)}x${String(size.height)}`);
      await launched.close();
      launched = undefined;
    }
  });
});

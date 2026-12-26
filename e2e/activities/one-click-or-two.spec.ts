import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/toy-desktop/lessons/one-click-or-two/activity.ts';
import { generateLevel } from '../../src/features/toy-desktop/lessons/one-click-or-two/level.ts';
import { strings } from '../../src/features/toy-desktop/lessons/one-click-or-two/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity, spokenIds } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { rangeOf } from '../support/reading.ts';
import { clickCenter, saveReviewScreenshot } from '../support/toyDesktop.ts';

const SEED = 2_468;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('one click selects the file without opening it, and two fast clicks open it', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);
    const pickPrompts = {
      Fox: strings.pickFox,
      Owl: strings.pickOwl,
      Boat: strings.pickBoat,
      Sunflower: strings.pickSunflower,
      Rainbow: strings.pickRainbow,
      Tractor: strings.pickTractor,
    };
    await expectInstructionSpoken(page, pickPrompts[level.target]);
    await expect(page.locator('[data-app="file-explorer"]')).toBeVisible();
    await saveReviewScreenshot(page, band, activity.id);
    await expectAccessible(page);

    const row = page.locator(`[data-item="${level.target}"] .td-item-open`);
    await clickCenter(page, row);
    await expect(page.locator(`[data-item="${level.target}"]`)).toHaveAttribute('data-selected', 'true');
    await expect(page.locator('[data-app="picture-viewer"]')).toHaveCount(0);

    await row.dblclick();
    await expect(page.locator('[data-app="picture-viewer"]')).toBeVisible();
    await expect.poll(() => spokenIds(page)).toContain(feedback.youDidIt.id);
  });
});

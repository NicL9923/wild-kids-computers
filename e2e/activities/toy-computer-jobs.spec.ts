import { expect, test } from '@playwright/test';
import type { Band } from '../../src/core/bands.ts';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/toy-desktop/lessons/toy-computer-jobs/activity.ts';
import { generateLevel } from '../../src/features/toy-desktop/lessons/toy-computer-jobs/level.ts';
import { strings } from '../../src/features/toy-desktop/lessons/toy-computer-jobs/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity, spokenIds } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { clickCenter, saveReviewScreenshot } from '../support/toyDesktop.ts';

/** Picks a seed that generates the `quiet-and-pond` job, which exercises sound and Settings. */
function seedForJob(job: 'quiet-and-pond' | 'folder-for-paintings', band: Band, difficulty: number): number {
  for (let seed = 1; seed <= 500; seed += 1) {
    if (generateLevel(roundSeed(seed, 0), difficulty, band).job === job) return seed;
  }
  throw new Error(`could not find seed for ${job} in ${band}`);
}

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('completes a multi-app job by muting sound and changing the background to Pond', async () => {
    const difficulty = band === 'band-9-12' ? 6 : 4;
    const seed = seedForJob('quiet-and-pond', band, difficulty);
    launched = await openActivity({ activity: activity.id, band, seed, difficulty });
    const { page } = launched;
    await expectInstructionSpoken(page, strings.quietAndPond);
    await saveReviewScreenshot(page, band, activity.id);
    await expectAccessible(page);

    // Mute system sound from the menu bar.
    await clickCenter(page, page.locator('[data-highlight-key="system-sound"]'));

    // Open Settings via the Apps launcher and choose Pond background.
    await clickCenter(page, page.locator('[data-launcher]'));
    await clickCenter(page, page.locator('[data-launch-app="settings"]'));
    await expect(page.locator('[data-app="settings"]')).toBeVisible();
    await clickCenter(page, page.locator('[data-wallpaper-choice="pond"] input'));

    await expect.poll(() => spokenIds(page)).toContain(feedback.youDidIt.id);
  });

  test('@click-to-place makes a folder and moves a picture into it', async () => {
    const difficulty = band === 'band-9-12' ? 6 : 4;
    const seed = seedForJob('folder-for-paintings', band, difficulty);
    launched = await openActivity({ activity: activity.id, band, seed, difficulty });
    const { page } = launched;
    await expectInstructionSpoken(page, strings.folderForPaintings);

    await clickCenter(page, page.locator('[data-desktop-icon="app:file-explorer"]'));
    await expect(page.locator('[data-app="file-explorer"]')).toBeVisible();
    await clickCenter(page, page.locator('[data-explorer-command="new-folder"]'));
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-item="New folder"]')).toBeVisible();

    await clickCenter(page, page.locator('[data-item="Butterfly"] .td-item-grip'));
    await clickCenter(page, page.locator('[data-item="New folder"]'));
    await expect.poll(() => spokenIds(page)).toContain(feedback.youDidIt.id);
  });
});

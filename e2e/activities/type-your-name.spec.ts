import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import activity from '../../src/features/computer-skills/activities/type-your-name/activity.ts';
import { generateLevel } from '../../src/features/computer-skills/activities/type-your-name/level.ts';
import { strings } from '../../src/features/computer-skills/activities/type-your-name/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity, saveBandScreenshot } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';

const SEED = 20_261_203;
let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('types the name card letters and shows the finished sign', async () => {
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: 1 });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), 1, band);

    await expectInstructionSpoken(page, strings.sampleInstruction);
    await expect(page.locator('.tyn-stage')).toHaveAttribute('data-name', level.sampleName);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    for (const [index, char] of Array.from(level.sampleName).entries()) {
      if (char !== char.toLowerCase()) {
        await page.keyboard.down('Shift');
        await page.keyboard.press(char);
        await page.keyboard.up('Shift');
      } else {
        await page.keyboard.press(char);
      }
      await expect(page.locator('.tyn-stage')).toHaveAttribute('data-typed', String(index + 1));
    }
    await expect(page.locator('.tyn-stage')).toHaveAttribute('data-done', 'true');
    await expect(page.locator('.tyn-showcase')).toBeVisible();
    await expect(page.locator('.wk-activity-stage')).toHaveAttribute('data-resting', 'true');
  });
});

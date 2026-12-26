import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { numberHandle } from '../../src/core/strings/shared/index.ts';
import activity from '../../src/features/computer-skills/activities/number-row/activity.ts';
import { generateLevel } from '../../src/features/computer-skills/activities/number-row/level.ts';
import { strings } from '../../src/features/computer-skills/activities/number-row/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import {
  expectInstructionSpoken,
  forEachBand,
  openActivity,
  saveBandScreenshot,
  spokenIds,
} from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';

const SEED = 20_261_201;
let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('presses each asked digit, rolls apples into the bowl, and finishes the round', async () => {
    const difficulty = band === 'band-3-5' ? 1 : 2;
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), difficulty, band);
    const first = level.digits[0];
    if (first === undefined) throw new Error('Expected at least one digit');

    await expectInstructionSpoken(page, strings.press);
    await expect.poll(() => spokenIds(page)).toContain(numberHandle(first).id);
    await expect(page.locator('.numrow-stage')).toHaveAttribute('data-digit', String(first));
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    for (const digit of level.digits) {
      await expect(page.locator('.numrow-stage')).toHaveAttribute('data-digit', String(digit));
      await page.keyboard.press(String(digit));
      await expect(page.locator('.numrow-bowl')).toHaveAttribute('data-filled', 'true');
    }
    await expect(page.locator('.wk-activity-stage')).toHaveAttribute('data-resting', 'true');
  });
});

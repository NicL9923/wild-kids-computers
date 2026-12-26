import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import activity from '../../src/features/computer-skills/activities/put-the-cursor-there/activity.ts';
import { generateLevel } from '../../src/features/computer-skills/activities/put-the-cursor-there/level.ts';
import { strings } from '../../src/features/computer-skills/activities/put-the-cursor-there/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity, saveBandScreenshot } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';

const SEED = 20_261_204;
let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('places the cursor in the gap, types the missing letter, and finishes the round', async () => {
    const difficulty = band === 'band-6-8' ? 1 : 3;
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), difficulty, band);

    await expectInstructionSpoken(page, strings.instruction);
    const input = page.locator('.cursor-input');
    await expect(input).toHaveValue(level.start);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    await input.focus();
    const movesLeft = level.caret - level.spot;
    for (let i = 0; i < movesLeft; i += 1) await page.keyboard.press('ArrowLeft');
    const missing = level.target[level.spot];
    if (missing === undefined) throw new Error('Expected a missing character');
    await page.keyboard.press(missing);
    await expect(input).toHaveValue(level.target);
    await expect(page.locator('.cursor-stage')).toHaveAttribute('data-fixed', 'true');
    await expect(page.locator('.wk-activity-stage')).toHaveAttribute('data-resting', 'true');
  });
});

import { expect, test } from '@playwright/test';
import activity from '../../src/features/computer-skills/activities/shell-buttons/activity.ts';
import { strings } from '../../src/features/computer-skills/activities/shell-buttons/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity, saveBandScreenshot } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';

const SEED = 20_261_205;
let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('presses each pretend shell button in order and finishes the round', async () => {
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: 1 });
    const { page } = launched;

    await expectInstructionSpoken(page, strings.instruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    for (const [step, button] of [
      ['replay', 'replay'],
      ['sound-off', 'sound'],
      ['sound-on', 'sound'],
      ['next', 'next'],
      ['exit', 'exit'],
    ] as const) {
      await expect(page.locator('.sbtn-stage')).toHaveAttribute('data-step', step);
      await page.locator(`[data-toy-button="${button}"]`).click();
    }
    await expect(page.locator('.wk-activity-stage')).toHaveAttribute('data-resting', 'true');
  });
});

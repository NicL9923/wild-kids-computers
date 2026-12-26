import { expect, test } from '@playwright/test';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/robot-painter/activities/robot-events/activity.ts';
import { steps } from '../../src/features/robot-painter/activities/robot-events/level.ts';
import { strings as eventStrings } from '../../src/features/robot-painter/activities/robot-events/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, saveBandScreenshot, spokenIds } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { openRobot } from '../support/robotPainter.ts';

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('adds a block to the second trigger and fires both events to solve the picture', async () => {
    const puzzle = steps[0];
    if (puzzle === undefined) throw new Error('Missing first event puzzle');
    launched = await openRobot({ activity: activity.id, band });
    const { page } = launched;
    await expect(page.locator('.re-screen')).toHaveAttribute('data-puzzle', puzzle.id);
    await expectInstructionSpoken(page, band === 'band-6-8' ? eventStrings.instructionSpace : eventStrings.instruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    // Select the second trigger tab, add an up arrow, then fire robot and second trigger.
    await page.locator('[data-tab="second"]').click();
    await page.locator('[data-arrow="up"]').click();
    await page.locator('[data-fire="robot"]').click();
    await page.locator('[data-fire="second"]').click();

    await expect(page.locator('.re-screen')).toHaveAttribute('data-solved', 'true');
    await expect(page.locator('[data-choice="next"]')).toBeVisible();
    await expect.poll(() => spokenIds(page)).toContain(feedback.youDidIt.id);
    await saveBandScreenshot(page, band, activity.id, 'solved');
  });
});

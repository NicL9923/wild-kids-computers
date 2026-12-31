import { expect, test } from '@playwright/test';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/robot-painter/activities/robot-event-loops/activity.ts';
import { steps } from '../../src/features/robot-painter/activities/robot-event-loops/level.ts';
import { strings as eventLoopStrings } from '../../src/features/robot-painter/activities/robot-event-loops/strings.ts';
import { toDraft } from '../../src/features/robot-painter/engine/program.ts';
import { buildProgram } from '../../src/features/robot-painter/engine/validate.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, saveBandScreenshot, spokenIds } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { enterBlocks, openRobot } from '../support/robotPainter.ts';

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('@click-to-place builds a repeat on the second trigger and fires both events to solve the picture', async () => {
    const puzzle = steps[0];
    if (puzzle === undefined) throw new Error('Missing first event-loops puzzle');
    launched = await openRobot({ activity: activity.id, band });
    const { page } = launched;
    await expect(page.locator('.rel-screen')).toHaveAttribute('data-puzzle', puzzle.id);
    await expectInstructionSpoken(page, eventLoopStrings.instruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    // Step 1 pre-fills the robot trigger. Build the red square repeat on the Space trigger.
    await page.locator('[data-tab="second"]').click();
    await enterBlocks(page, puzzle.toolbox, buildProgram([]), 'main', toDraft(puzzle.solution.second).blocks);
    // Fire both triggers (in either order) to draw both squares.
    await page.locator('[data-fire="second"]').click();
    await page.locator('[data-fire="robot"]').click();

    await expect(page.locator('.rel-screen')).toHaveAttribute('data-solved', 'true');
    await expect(page.locator('[data-choice="next"]')).toBeVisible();
    await expect.poll(() => spokenIds(page)).toContain(feedback.youDidIt.id);
    await saveBandScreenshot(page, band, activity.id, 'solved');
  });
});

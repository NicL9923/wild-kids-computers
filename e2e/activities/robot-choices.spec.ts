import { expect, test } from '@playwright/test';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/robot-painter/activities/robot-choices/activity.ts';
import { steps } from '../../src/features/robot-painter/activities/robot-choices/level.ts';
import { strings as choiceStrings } from '../../src/features/robot-painter/activities/robot-choices/strings.ts';
import { toDraft } from '../../src/features/robot-painter/engine/program.ts';
import { buildProgram } from '../../src/features/robot-painter/engine/validate.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, kitTime, saveBandScreenshot, spokenIds } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { enterBlocks, openRobot } from '../support/robotPainter.ts';

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('@click-to-place builds an if program that solves both gardens side by side', async () => {
    const puzzle = steps[0];
    if (puzzle === undefined) throw new Error('Missing first choice puzzle');
    launched = await openRobot({ activity: activity.id, band });
    const { page } = launched;
    await expect(page.locator('.rc-screen')).toHaveAttribute('data-puzzle', puzzle.id);
    await expectInstructionSpoken(page, choiceStrings.introIfRock);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    await enterBlocks(page, puzzle.toolbox, buildProgram([]), 'main', toDraft(puzzle.solution).blocks);
    await page.locator('[data-control="go"]').click();
    // Advance the pinned kit clock so every step runs on both boards side by side.
    for (let tick = 0; tick < 8; tick++) await kitTime(page).advance(300);

    await expect(page.locator('.rc-screen')).toHaveAttribute('data-solved', 'true', { timeout: 10_000 });
    await expect(page.locator('[data-choice="next"]')).toBeVisible();
    await expect.poll(() => spokenIds(page)).toContain(feedback.youDidIt.id);
    await saveBandScreenshot(page, band, activity.id, 'solved');
  });
});

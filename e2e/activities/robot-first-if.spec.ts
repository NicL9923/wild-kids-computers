import { expect, test } from '@playwright/test';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import { strings as choiceStrings } from '../../src/features/robot-painter/activities/robot-choices/strings.ts';
import activity from '../../src/features/robot-painter/activities/robot-first-if/activity.ts';
import { steps } from '../../src/features/robot-painter/activities/robot-first-if/level.ts';
import { strings as firstIfStrings } from '../../src/features/robot-painter/activities/robot-first-if/strings.ts';
import { boardWorld } from '../../src/features/robot-painter/engine/choices.ts';
import { runProgram } from '../../src/features/robot-painter/engine/interpreter.ts';
import { toDraft } from '../../src/features/robot-painter/engine/program.ts';
import { buildProgram } from '../../src/features/robot-painter/engine/validate.ts';
import { stepPause } from '../../src/features/robot-painter/timing.ts';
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
  test('@click-to-place builds an arrow-based if program that solves both boards', async () => {
    const puzzle = steps[0];
    if (puzzle === undefined) throw new Error('Missing first-if puzzle');
    launched = await openRobot({ activity: activity.id, band });
    const { page } = launched;
    await expect(page.locator('.rc-screen')).toHaveAttribute('data-puzzle', puzzle.id);
    await expect
      .poll(() => spokenIds(page))
      .toEqual(expect.arrayContaining([choiceStrings.introIfRock.id, firstIfStrings.instruction.id]));
    await expect(page.locator('.wk-instruction-text')).toHaveText(firstIfStrings.instruction.text);
    await expectInstructionSpoken(page, firstIfStrings.instruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    await enterBlocks(page, puzzle.toolbox, buildProgram([]), 'main', toDraft(puzzle.solution).blocks);
    await page.locator('[data-control="go"]').click();
    const maxSteps = Math.max(...puzzle.boards.map((board) => runProgram(puzzle.solution, boardWorld(board)).steps));
    const pause = stepPause(maxSteps, band);
    for (let tick = 0; tick < maxSteps + 2; tick++) await kitTime(page).advance(pause);

    await expect(page.locator('.rc-screen')).toHaveAttribute('data-solved', 'true', { timeout: 10_000 });
    await expect(page.locator('[data-choice="next"]')).toBeVisible();
    await expect.poll(() => spokenIds(page)).toContain(feedback.youDidIt.id);
    await saveBandScreenshot(page, band, activity.id, 'solved');
  });
});

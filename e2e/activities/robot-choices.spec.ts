import { expect, test } from '@playwright/test';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/robot-painter/activities/robot-choices/activity.ts';
import { steps } from '../../src/features/robot-painter/activities/robot-choices/level.ts';
import { strings as choiceStrings } from '../../src/features/robot-painter/activities/robot-choices/strings.ts';
import { toDraft } from '../../src/features/robot-painter/engine/program.ts';
import { buildProgram } from '../../src/features/robot-painter/engine/validate.ts';
import { boardWorld } from '../../src/features/robot-painter/engine/choices.ts';
import { runProgram } from '../../src/features/robot-painter/engine/interpreter.ts';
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
  test('@click-to-place builds an if program that solves both gardens side by side', async () => {
    const puzzle = steps[0];
    if (puzzle === undefined) throw new Error('Missing first choice puzzle');
    launched = await openRobot({ activity: activity.id, band });
    const { page } = launched;
    await expect(page.locator('.rc-screen')).toHaveAttribute('data-puzzle', puzzle.id);
    await expect
      .poll(() => spokenIds(page))
      .toEqual(expect.arrayContaining([choiceStrings.introIfRock.id, choiceStrings.instruction.id]));
    await expect(page.locator('.wk-instruction-text')).toHaveText(choiceStrings.instruction.text);
    await expectInstructionSpoken(page, choiceStrings.instruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    await enterBlocks(page, puzzle.toolbox, buildProgram([]), 'main', toDraft(puzzle.solution).blocks);
    await page.locator('[data-control="go"]').click();
    // Advance the pinned kit clock using the shared step pause so every step runs on both boards.
    const maxSteps = Math.max(...puzzle.boards.map((board) => runProgram(puzzle.solution, boardWorld(board)).steps));
    const pause = stepPause(maxSteps, band);
    for (let tick = 0; tick < maxSteps + 2; tick++) await kitTime(page).advance(pause);

    await expect(page.locator('.rc-screen')).toHaveAttribute('data-solved', 'true', { timeout: 10_000 });
    await expect(page.locator('[data-choice="next"]')).toBeVisible();
    await expect.poll(() => spokenIds(page)).toContain(feedback.youDidIt.id);
    await saveBandScreenshot(page, band, activity.id, 'solved');
  });

  test('combines repeat-until and if-else to navigate around rocks on both boards', async () => {
    const stepIndex = steps.findIndex((each) => each.id === 'untilFlowerAroundRocks');
    const puzzle = steps[stepIndex];
    if (puzzle === undefined) throw new Error('Missing untilFlowerAroundRocks');
    launched = await openRobot({ activity: activity.id, band, step: stepIndex });
    const { page } = launched;
    await expect(page.locator('.rc-screen')).toHaveAttribute('data-puzzle', puzzle.id);

    await enterBlocks(page, puzzle.toolbox, buildProgram([]), 'main', toDraft(puzzle.solution).blocks);
    await saveBandScreenshot(page, band, activity.id, 'until-if-else');
    await expectAccessible(page);

    await page.locator('[data-control="go"]').click();
    const maxSteps = Math.max(...puzzle.boards.map((board) => runProgram(puzzle.solution, boardWorld(board)).steps));
    const pause = stepPause(maxSteps, band);
    for (let tick = 0; tick < maxSteps + 4; tick++) await kitTime(page).advance(pause);

    await expect(page.locator('.rc-screen')).toHaveAttribute('data-solved', 'true', { timeout: 10_000 });
    await saveBandScreenshot(page, band, activity.id, 'until-if-else-solved');
  });
});

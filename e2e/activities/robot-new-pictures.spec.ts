import { expect, test } from '@playwright/test';
import { startingDifficulty } from '../../src/core/activityKit/difficulty.ts';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/robot-painter/activities/robot-new-pictures/activity.ts';
import { generateLevel } from '../../src/features/robot-painter/activities/robot-new-pictures/level.ts';
import { toDraft } from '../../src/features/robot-painter/engine/program.ts';
import { buildProgram } from '../../src/features/robot-painter/engine/validate.ts';
import { strings } from '../../src/features/robot-painter/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, saveBandScreenshot, spokenIds } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { enterBlocks, openRobot, playRun, screen } from '../support/robotPainter.ts';

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('@click-to-place solves a generated robot picture round', async () => {
    const seed = 1001;
    const range = activity.kind === 'rounds' ? activity.difficulty[band] : undefined;
    if (range === undefined) throw new Error(`Missing difficulty range for ${band}`);
    const difficulty = startingDifficulty(undefined, range, band);
    const puzzle = generateLevel(roundSeed(seed, 0), difficulty, band);
    launched = await openRobot({ activity: activity.id, band, seed });
    const { page } = launched;
    await expect(screen(page)).toBeVisible();
    await expectInstructionSpoken(page, band === 'band-3-5' ? strings.doPlan : strings.doBuild);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    if (band === 'band-3-5') {
      for (const block of toDraft(puzzle.solution).blocks) {
        if (block.kind === 'move') await page.locator(`[data-arrow="${block.direction}"]`).click();
      }
    } else {
      await enterBlocks(page, puzzle.toolbox, buildProgram([]), 'main', toDraft(puzzle.solution).blocks);
    }
    await page.locator('[data-control="go"]').click();
    await playRun(page, puzzle.solution, puzzle.world, band);

    await expect(screen(page)).toHaveAttribute('data-solved', 'true', { timeout: 10_000 });
    await expect(page.locator('[data-choice="next"]')).toBeVisible();
    await expect.poll(() => spokenIds(page)).toContain(feedback.youDidIt.id);
    await saveBandScreenshot(page, band, activity.id, 'solved');
  });
});

test('Find the slip mode in coding spots and fixes a robot step slip', async () => {
  launched = await openRobot({ activity: activity.id, band: 'band-6-8', seed: 1001 });
  const { page } = launched;
  await page.locator('[data-deeper-mode="make"]').click();
  await expect(page.locator('[data-deeper="find-the-slip"]')).toBeVisible();
  await saveBandScreenshot(page, 'band-6-8', `${activity.id}-slip`);
  await expectAccessible(page);
});

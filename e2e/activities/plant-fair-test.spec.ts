import { expect, test, type Page } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/early-learning/activities/plant-fair-test/activity.ts';
import {
  generateLevel,
  type PlantFairTestLevel,
} from '../../src/features/early-learning/activities/plant-fair-test/level.ts';
import {
  RIGHT_CHOICE,
  runScenarioById,
} from '../../src/features/early-learning/activities/plant-fair-test/scenarios.ts';
import { strings } from '../../src/features/early-learning/activities/plant-fair-test/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import {
  expectInstructionSpoken,
  forEachBand,
  openActivity,
  saveBandScreenshot,
  secondLevel,
  spokenIds,
} from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { expectTargetsFit, rangeOf } from '../support/reading.ts';

const SEED = 4_242;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

async function expectRoundShows(page: Page, level: PlantFairTestLevel): Promise<void> {
  if (level.mode === 'run') {
    await expect(page.locator('[data-action="run-test"]')).toBeVisible();
    await expect(page.locator('[data-toggle]')).toHaveCount(level.variables.length);
  } else {
    await expect(page.locator('[data-choice]')).toHaveCount(level.choices.length);
  }
}

forEachBand(activity.bands, (band) => {
  test('sets up a fair test, accepts any prediction, and checks what the plants showed', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expectRoundShows(page, level);
    await expectInstructionSpoken(page, level.mode === 'run' ? strings.instruction : strings.evalInstruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    if (level.mode === 'run') {
      const scenario = runScenarioById(level.scenarioId);
      // Toggle any variables on Plant B so only scenario.testVar differs from Plant A.
      for (const variable of level.variables) {
        const want = variable === scenario.testVar ? !level.plantA[variable] : level.plantA[variable];
        if (level.initialB[variable] !== want) {
          await page.locator(`[data-toggle="${variable}"]`).click();
        }
      }
      await page.locator('[data-action="run-test"]').click();
      await expect(page.locator('[data-phase="predict"]')).toBeVisible();
      await expectInstructionSpoken(page, strings.predictInstruction);

      // Every prediction is accepted without penalty.
      await page.locator('[data-predict="b-taller"]').click();
      await expect(page.locator('[data-phase="conclude"]')).toBeVisible();
      await saveBandScreenshot(page, band, `${activity.id}-result`);
      await expectAccessible(page);

      await page.locator(`[data-choice="${RIGHT_CHOICE}"]`).click();
      await expect(page.locator(`[data-choice="${RIGHT_CHOICE}"]`)).toHaveAttribute('data-answer', 'true');
      await expect.poll(() => spokenIds(page)).toContain(feedback.thatsIt.id);
    } else {
      await page.locator(`[data-choice="${RIGHT_CHOICE}"]`).click();
      await expect(page.locator(`[data-choice="${RIGHT_CHOICE}"]`)).toHaveAttribute('data-answer', 'true');
      await expect.poll(() => spokenIds(page)).toContain(feedback.thatsIt.id);
    }
    await expectRoundShows(page, secondLevel(activity, SEED, min, band));
  });

  test('fits the hardest round of the band at every review size', async () => {
    const { max } = rangeOf(activity, band);
    const level = generateLevel(roundSeed(SEED, 0), max, band);
    await expectTargetsFit(
      {
        activity,
        band,
        seed: SEED,
        difficulty: max,
        targets: level.mode === 'run' ? ['[data-toggle]', '[data-action="run-test"]'] : ['[data-choice]'],
        ready: (page) => expectRoundShows(page, level),
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

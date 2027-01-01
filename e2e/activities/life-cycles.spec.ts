import { expect, test, type Page } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/early-learning/activities/life-cycles/activity.ts';
import { COMPARE_ANSWER } from '../../src/features/early-learning/activities/life-cycles/cycles.ts';
import { generateLevel, type LifeCyclesLevel } from '../../src/features/early-learning/activities/life-cycles/level.ts';
import { strings } from '../../src/features/early-learning/activities/life-cycles/strings.ts';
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

async function expectRoundShows(page: Page, level: LifeCyclesLevel): Promise<void> {
  if (level.mode === 'order') {
    await expect(page.locator('[data-stage]')).toHaveCount(level.tray.length);
    await expect(page.locator('[data-cycle-slot]')).toHaveCount(level.stages.length);
  } else {
    await expect(page.locator('[data-choice]')).toHaveCount(level.choices.length);
  }
}

forEachBand(activity.bands, (band) => {
  test('@click-to-place orders the life cycle or compares two cycles', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expectRoundShows(page, level);
    await expectInstructionSpoken(
      page,
      level.mode === 'compare'
        ? strings.instructionCompare
        : level.loop
          ? strings.instructionLoop
          : strings.instruction,
    );
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    if (level.mode === 'order') {
      const openStages = level.anchorFirst ? level.stages.slice(1) : level.stages;
      for (const stage of openStages) {
        const slotIndex = level.stages.findIndex((each) => each.id === stage.id);
        await page.locator(`[data-stage="${stage.id}"]`).click();
        await expect(page.locator(`[data-stage="${stage.id}"]`)).toHaveAttribute('data-carried', 'true');
        await page.locator(`[data-cycle-slot="${String(slotIndex)}"]`).click();
        await expect(
          page.locator(`[data-cycle-slot="${String(slotIndex)}"] [data-placed-stage="${stage.id}"]`),
        ).toBeVisible();
      }
      await expect.poll(() => spokenIds(page)).toContain(feedback.youDidIt.id);
    } else {
      await page.locator(`[data-choice="${COMPARE_ANSWER}"]`).click();
      await expect(page.locator(`[data-choice="${COMPARE_ANSWER}"]`)).toHaveAttribute('data-answer', 'true');
      // The reason is said first, and its clip can be longer than the usual wait.
      await expect.poll(() => spokenIds(page), { timeout: 15_000 }).toContain(feedback.thatsIt.id);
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
        targets: level.mode === 'order' ? ['[data-stage]', '[data-cycle-slot]'] : ['[data-choice]'],
        ready: (page) => expectRoundShows(page, level),
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

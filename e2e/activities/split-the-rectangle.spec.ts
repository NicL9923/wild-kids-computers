import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import type { Band } from '../../src/core/bands.ts';
import activity from '../../src/features/early-learning/activities/split-the-rectangle/activity.ts';
import { generateLevel } from '../../src/features/early-learning/activities/split-the-rectangle/level.ts';
import { strings } from '../../src/features/early-learning/activities/split-the-rectangle/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity, saveBandScreenshot } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { expectTargetsFit, rangeOf } from '../support/reading.ts';

const SEED = 4_242;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band: Band) => {
  test('solves a split rectangle multiplication round', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);
    if (level.mode !== 'whole') throw new Error('Expected whole mode at min');

    await expect(page.locator('[data-choice]').first()).toBeVisible();
    await expectInstructionSpoken(page, strings.wholeInstruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    await page.locator(`[data-choice="${String(level.answer)}"]`).click();
    await expect(page.locator(`[data-choice="${String(level.answer)}"]`)).toHaveAttribute('data-answer', 'true');
  });

  test('solves a missing partial product before finding the total', async () => {
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: 5 });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), 5, band);
    if (level.mode !== 'whole' || level.missingCellIndex === null) throw new Error('Expected missing cell at level 5');
    const missing = level.cells[level.missingCellIndex];
    if (missing === undefined) throw new Error('Missing cell not found');

    await expectInstructionSpoken(page, strings.partInstruction);
    await saveBandScreenshot(page, band, `${activity.id}-2x2`);
    await expectAccessible(page);

    // The tens×tens box must be visibly larger in both width and height than the ones×ones box.
    const boxes = await page.locator('.sr-box').evaluateAll((elements) =>
      elements.map((element) => {
        const rect = element.getBoundingClientRect();
        return { width: rect.width, height: rect.height };
      }),
    );
    expect(boxes.length).toBe(4);
    expect(boxes[0]?.width ?? 0).toBeGreaterThan((boxes[3]?.width ?? 0) * 1.15);
    expect(boxes[0]?.height ?? 0).toBeGreaterThan((boxes[3]?.height ?? 0) * 1.15);

    await page.locator(`[data-part-choice="${String(missing.product)}"]`).click();
    await page.locator(`[data-choice="${String(level.answer)}"]`).click();
    await expect(page.locator(`[data-choice="${String(level.answer)}"]`)).toHaveAttribute('data-answer', 'true');
  });

  test('fits the hardest round of the band at review sizes', async () => {
    const { max } = rangeOf(activity, band);
    await expectTargetsFit(
      {
        activity,
        band,
        seed: SEED,
        difficulty: max,
        targets: ['[data-part-choice]'],
        ready: (page) => expect(page.locator('[data-part-choice]').first()).toBeVisible(),
        smallest: true,
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

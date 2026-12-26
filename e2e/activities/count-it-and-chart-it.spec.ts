import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import activity from '../../src/features/toy-desktop/lessons/count-it-and-chart-it/activity.ts';
import { generateLevel } from '../../src/features/toy-desktop/lessons/count-it-and-chart-it/level.ts';
import { strings } from '../../src/features/toy-desktop/lessons/count-it-and-chart-it/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { rangeOf } from '../support/reading.ts';
import { clickCenter, saveReviewScreenshot } from '../support/toyDesktop.ts';

const SEED = 7_404;
let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('builds the chart, answers the question, and starts round 2', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    const startInstruction = level.mode === 'meadow' ? strings.instruction : strings.tableInstruction;
    await expectInstructionSpoken(page, startInstruction);
    await saveReviewScreenshot(page, band, activity.id);
    await expectAccessible(page);

    if (level.mode === 'meadow') {
      const items = page.locator('[data-meadow-item]');
      const count = await items.count();
      expect(count).toBe(level.meadowItems.length);
      for (let i = 0; i < count; i++) {
        await clickCenter(page, items.nth(i));
      }
      await saveReviewScreenshot(page, band, `${activity.id}-finished`);
      await clickCenter(page, page.locator(`[data-chart-choice="${level.answer}"]`));
      await expect(page.locator('[data-meadow-item][data-counted="false"]')).toHaveCount(
        generateLevel(roundSeed(SEED, 1), min, band).meadowItems.length,
      );
    } else {
      for (const cat of level.categories) {
        const input = page.locator(`[data-count-input="${cat.id}"]`);
        await input.fill(String(cat.count));
        await expect(page.locator(`[data-bar-count="${cat.id}"]`)).toHaveText(String(cat.count));
      }
      await expect
        .poll(() =>
          page
            .locator('.cic-bar-fill')
            .evaluateAll((bars) => bars.every((bar) => bar.getBoundingClientRect().width > 10)),
        )
        .toBe(true);
      await clickCenter(page, page.locator('[data-action="check-table"]'));
      await clickCenter(page, page.locator('[data-action="sort-table"]'));
      await saveReviewScreenshot(page, band, `${activity.id}-sorted`);
      await clickCenter(page, page.locator(`[data-chart-choice="${level.answer}"]`));
      await expect(page.locator('[data-action="check-table"]')).toBeVisible();
    }
  });
});

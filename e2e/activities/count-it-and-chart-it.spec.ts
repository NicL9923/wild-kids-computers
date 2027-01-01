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
      await clickCenter(page, page.locator(`[data-chart-choice="${String(level.answer)}"]`));
      const next = generateLevel(roundSeed(SEED, 1), min, band);
      if (next.mode !== 'meadow') throw new Error('Expected meadow round 2');
      await expect(page.locator('[data-meadow-item][data-counted="false"]')).toHaveCount(next.meadowItems.length);
    } else if (level.mode === 'table') {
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
      await clickCenter(page, page.locator(`[data-chart-choice="${String(level.answer)}"]`));
      await expect(page.locator('[data-action="check-table"]')).toBeVisible();
    }
  });
});

test('reads scaled bars at 6-8 level 5 and completes a 9-12 data investigation at level 6', async () => {
  launched = await openActivity({ activity: activity.id, band: 'band-6-8', seed: SEED, difficulty: 5 });
  const scaled = generateLevel(roundSeed(SEED, 0), 5, 'band-6-8');
  if (scaled.mode !== 'scaled-bars') throw new Error('Expected scaled-bars at 6-8 L5');
  await expect(launched.page.locator('[data-testid="cic-scale-legend"]')).toBeVisible();
  const [firstId, secondId] = scaled.comparePair;
  await expect(launched.page.locator('.cic-panel-title')).toContainText(
    `How many more ${strings[`plural-${firstId}`].text} than ${strings[`plural-${secondId}`].text}?`,
  );
  await saveReviewScreenshot(launched.page, 'band-6-8', `${activity.id}-scaled`);
  await expectAccessible(launched.page);
  await clickCenter(launched.page, launched.page.locator(`[data-number-choice="${String(scaled.answer)}"]`));
  await expect(launched.page.locator('[data-mode="scaled-bars"]')).toHaveAttribute('data-resting', 'true');
  await launched.close();
  launched = undefined;

  launched = await openActivity({ activity: activity.id, band: 'band-9-12', seed: SEED, difficulty: 6 });
  const inv = generateLevel(roundSeed(SEED, 0), 6, 'band-9-12');
  if (inv.mode !== 'investigate') throw new Error('Expected investigate at 9-12 L6');
  const { page } = launched;
  await expectInstructionSpoken(page, strings.invPickQuestion);
  await clickCenter(page, page.locator(`[data-question-choice="${inv.rightQuestion}"]`));
  await clickCenter(page, page.locator(`[data-clean-row="${inv.badRowId}"]`));
  await clickCenter(page, page.locator('[data-action="fix-bad-row"]'));
  await clickCenter(page, page.locator('[data-action="add-total"]'));
  await expect(page.locator('[data-testid="cic-total-value"]')).toHaveText(String(inv.total));
  await clickCenter(page, page.locator(`[data-chart-kind="${inv.rightChart}"]`));
  await expect(page.locator('.wk-feedback-mark')).toHaveCount(0);
  await saveReviewScreenshot(page, 'band-9-12', `${activity.id}-investigate`);
  await expectAccessible(page);
  await clickCenter(page, page.locator(`[data-claim-choice="${inv.rightClaim}"]`));
  await expect(page.locator('[data-mode="investigate"]')).toHaveAttribute('data-resting', 'true');
});

import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { asContentBand, asLookBand } from '../../src/core/bands.ts';
import activity from '../../src/features/life-prep/activities/read-a-paycheck/activity.ts';
import { generateLevel } from '../../src/features/life-prep/activities/read-a-paycheck/level.ts';
import { strings } from '../../src/features/life-prep/activities/read-a-paycheck/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import {
  expectInstructionSpoken,
  forEachBand,
  openActivity,
  saveBandScreenshot,
  spokenIds,
} from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';

const SEED = 5_101;
let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('fills an empty box on the perforated pay stub, speaks why on a miss, and shows official source', async () => {
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: 1 });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), 1, asContentBand(band), asLookBand(band));
    const answerKey = String(level.amountAnswer);

    await expect(page.locator('.lp-stage')).toBeVisible();
    await expect(page.locator(`[data-blank="${level.ask}"]`)).toHaveAttribute('data-filled', 'false');
    await expectInstructionSpoken(page, strings.instruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    const wrongKey = String(level.amountChoices.find((c) => c !== level.amountAnswer));
    await page.locator(`[data-choice="${wrongKey}"]`).click();
    await expect(page.locator(`[data-choice="${wrongKey}"]`)).toHaveAttribute('data-tried', 'true');
    await expect(page.locator('[data-why-note="true"]')).toBeVisible();

    await page.locator(`[data-choice="${answerKey}"]`).click();
    await expect(page.locator(`[data-choice="${answerKey}"]`)).toHaveAttribute('data-answer', 'true');
    await expect(page.locator(`[data-blank="${level.ask}"]`)).toHaveAttribute('data-filled', 'true');
    await expect(page.locator('[data-official-source="true"]')).toBeVisible();
    await expect.poll(() => spokenIds(page)).toContain(strings.instruction.id);

    await page.locator('[data-action="next"]').click();
    await expect(page.locator('.wk-activity-stage[data-resting="true"]')).toBeVisible();
  });

  test('taps the arithmetic slip directly on the overtime pay stub at level 5', async () => {
    launched = await openActivity({ activity: activity.id, band, seed: SEED + 3, difficulty: 5 });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED + 3, 0), 5, asContentBand(band), asLookBand(band));

    await saveBandScreenshot(page, band, activity.id, 'slip');
    await expectAccessible(page);
    const slipBtn = page.locator(`.lp-doc [data-choice="${String(level.slipLine)}"]`);
    await slipBtn.click();
    await expect(slipBtn).toHaveAttribute('data-answer', 'true');
    await page.locator('[data-action="next"]').click();
    await expect(page.locator('.wk-activity-stage[data-resting="true"]')).toBeVisible();
  });
});

import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { asContentBand, asLookBand, type Band } from '../../src/core/bands.ts';
import { documentNames } from '../../src/core/platform/names.ts';
import { progressDocument } from '../../src/core/storage/schemas.ts';
import activity from '../../src/features/life-prep/activities/compare-two-offers/activity.ts';
import { generateLevel } from '../../src/features/life-prep/activities/compare-two-offers/level.ts';
import { strings } from '../../src/features/life-prep/activities/compare-two-offers/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import {
  expectInstructionSpoken,
  forEachBand,
  goToActivity,
  openActivity,
  resizeWindow,
  saveBandScreenshot,
} from '../support/activity.ts';
import { FIXTURE_PROFILE, launchApp, type LaunchedApp } from '../support/launchApp.ts';

async function openPastLevel(band: Band, seed: number, difficulty: number): Promise<LaunchedApp> {
  const progress = {
    ...progressDocument.defaults(),
    activities: {
      [activity.id]: {
        difficulty,
        hadCleanRound: true,
        daysPracticed: ['2026-11-10', '2026-11-11'],
        recentRounds: [],
        secured: { lookBand: 'band-13-17' as const, level: 4 },
      },
    },
  };
  const opened = await launchApp(
    { band, seed, difficulty, activity: activity.id },
    { documents: { [documentNames.progress(FIXTURE_PROFILE.id)]: JSON.stringify(progress) } },
  );
  await resizeWindow(opened, { width: 1280, height: 800 });
  await goToActivity(opened.page, activity.id);
  await expect(opened.page.locator('.lp-stage')).toBeVisible();
  return opened;
}

const SEED = 5_106;
let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('weighs pay, benefits, and commute costs across two job offers', async () => {
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: 3 });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), 3, asContentBand(band), asLookBand(band));
    const answerKey = String(level.deltaAnswerId);

    await expect(page.locator('.lp-stage')).toBeVisible();
    await expectInstructionSpoken(page, strings.instruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    await page.locator(`[data-choice="${answerKey}"]`).click();
    await expect(page.locator(`[data-choice="${answerKey}"]`)).toHaveAttribute('data-answer', 'true');
    await expect(page.locator('[data-official-source="true"]')).toBeVisible();

    await page.locator('[data-action="next"]').click();
    await expect(page.locator('.wk-activity-stage[data-resting="true"]')).toBeVisible();
  });

  test('compares schedule fit and total value at level 5', async () => {
    launched = await openPastLevel(band, SEED + 3, 5);
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED + 3, 0), 5, asContentBand(band), asLookBand(band));
    const answerKey = String(level.keyAnswer);

    await saveBandScreenshot(page, band, activity.id, 'schedule');
    await expectAccessible(page);
    await page.locator(`[data-choice="${answerKey}"]`).click();
    await expect(page.locator(`[data-choice="${answerKey}"]`)).toHaveAttribute('data-answer', 'true');
    await page.locator('[data-action="next"]').click();
    await expect(page.locator('.wk-activity-stage[data-resting="true"]')).toBeVisible();
  });
});

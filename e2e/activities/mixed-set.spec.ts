import { expect, test, type Page } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import type { Band } from '../../src/core/bands.ts';
import { documentNames } from '../../src/core/platform/names.ts';
import { saveDocument } from '../../src/core/storage/document.ts';
import { progressDocument, settingsDocument } from '../../src/core/storage/schemas.ts';
import activity from '../../src/features/early-learning/activities/mixed-set/activity.ts';
import { strings } from '../../src/features/early-learning/activities/mixed-set/strings.ts';
import { generateLevel as genShapes } from '../../src/features/early-learning/activities/four-sided-shapes/level.ts';
import { generateLevel as genSlipSum } from '../../src/features/early-learning/activities/find-the-slip-sum/level.ts';
import { generateLevel as genSlipSentence } from '../../src/features/early-learning/activities/find-the-slip-sentence/level.ts';
import { expectAccessible } from '../support/accessibility.ts';
import {
  expectInstructionSpoken,
  forEachBand,
  goToActivity,
  openActivity,
  saveBandScreenshot,
  spokenIds,
} from '../support/activity.ts';
import { FIXTURE_PROFILE, launchApp, type LaunchedApp } from '../support/launchApp.ts';

const SEED = 5_505;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

async function encodeProgress(value: ReturnType<typeof progressDocument.defaults>): Promise<string> {
  let text = '';
  await saveDocument(
    {
      write: (_name, written) => {
        text = written;
        return Promise.resolve();
      },
    },
    documentNames.progress(FIXTURE_PROFILE.id),
    progressDocument,
    value,
  );
  return text;
}

async function encodeSettings(value: ReturnType<typeof settingsDocument.defaults>): Promise<string> {
  let text = '';
  await saveDocument(
    {
      write: (_name, written) => {
        text = written;
        return Promise.resolve();
      },
    },
    documentNames.settings(FIXTURE_PROFILE.id),
    settingsDocument,
    value,
  );
  return text;
}

async function solveSubRound(page: Page, id: string, seed: number, difficulty: number, band: Band): Promise<void> {
  if (id === 'four-sided-shapes') {
    const level = genShapes(seed, difficulty, band);
    for (const shapeId of level.matchingIds) {
      await page.locator(`.fss-card[data-shape="${shapeId}"]`).click();
    }
    await page.locator('[data-few-done="true"]').click();
    return;
  }
  if (id === 'find-the-slip-sum') {
    const level = genSlipSum(seed, difficulty, band);
    await page.locator(`[data-slip-step="${level.puzzle.slipStepId}"]`).click();
    await page.locator(`[data-slip-fix="${level.puzzle.correctFixId}"]`).click();
    return;
  }
  if (id === 'find-the-slip-sentence') {
    const level = genSlipSentence(seed, difficulty, band);
    await page.locator(`[data-slip-step="${level.puzzle.slipStepId}"]`).click();
    await page.locator(`[data-slip-fix="${level.puzzle.correctFixId}"]`).click();
    return;
  }
  throw new Error(`Unexpected activity in mixed set: ${id}`);
}

forEachBand(activity.bands, (band) => {
  test('plays one round each from three known visible games and skips hidden or restricted ones', async () => {
    const played = (difficulty: number) => ({
      difficulty,
      recentRounds: [{ mistakes: 0, hintsUsed: 0, at: 1_700_000_000_000, level: difficulty, lookBand: band }],
      daysPracticed: ['2026-01-01'],
    });
    const diff = band === 'band-6-8' ? 1 : 3;
    const progressText = await encodeProgress({
      version: 3,
      activities: {
        'four-sided-shapes': played(diff),
        'find-the-slip-sum': played(diff),
        'find-the-slip-sentence': played(diff),
        // Hidden game & teen-restricted game must never be picked.
        'ways-to-make-ten': played(diff),
        'read-a-paycheck': played(1),
      },
    });
    const settingsText = await encodeSettings({
      ...settingsDocument.defaults(),
      hiddenActivities: ['ways-to-make-ten'],
    });

    launched = await launchApp(
      { band, seed: SEED, activity: activity.id },
      {
        documents: {
          [documentNames.progress(FIXTURE_PROFILE.id)]: progressText,
          [documentNames.settings(FIXTURE_PROFILE.id)]: settingsText,
        },
      },
    );
    const { page } = launched;
    await goToActivity(page, activity.id);

    await expect(page.locator('[data-mixed-ready="true"]')).toBeVisible();
    await expect(page.locator('[data-mixed-intro-settled="true"]')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('[data-mixed-item]')).toHaveCount(3);
    // Neither the hidden activity nor the teen-only activity appears.
    await expect(page.locator('[data-mixed-item="ways-to-make-ten"]')).toHaveCount(0);
    await expect(page.locator('[data-mixed-item="read-a-paycheck"]')).toHaveCount(0);

    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    const mixedSeed = roundSeed(SEED, 0);
    for (let slot = 0; slot < 3; slot += 1) {
      await expect(page.locator('[data-mixed-slot]')).toHaveAttribute('data-mixed-slot', String(slot), {
        timeout: 20_000,
      });
      const subId = await page.locator('[data-sub-activity]').getAttribute('data-sub-activity');
      if (subId === null) throw new Error('Missing sub-activity id');
      await solveSubRound(page, subId, roundSeed(mixedSeed, slot), diff, band);
    }

    // The set ends once the last game's reason has been said.
    await expect(page.locator('.wk-activity-stage')).toHaveAttribute('data-resting', 'true', { timeout: 20_000 });
    await expect.poll(() => spokenIds(page)).toContain(strings.finishLine.id);
  });
});

test('asks the child to play three games first when fewer than three known games exist', async () => {
  launched = await openActivity({ activity: activity.id, band: 'band-6-8', seed: SEED, difficulty: 1 });
  const { page } = launched;
  await expect(page.locator('[data-mixed-ready="false"]')).toBeVisible();
  await expectInstructionSpoken(page, strings.playThreeFirst);
  await expectAccessible(page);
});

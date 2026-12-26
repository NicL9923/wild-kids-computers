import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import type { Band } from '../../src/core/bands.ts';
import { feedback } from '../../src/core/strings/shared/index.ts';
import activity from '../../src/features/early-learning/activities/read-and-find-out/activity.ts';
import { generateLevel, type ReadLevel } from '../../src/features/early-learning/activities/read-and-find-out/level.ts';
import { strings } from '../../src/features/early-learning/activities/read-and-find-out/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import {
  expectInstructionSpoken,
  forEachBand,
  openActivity,
  saveBandScreenshot,
  spokenIds,
} from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { expectTargetsFit, rangeOf, tabTo } from '../support/reading.ts';

const SEED = 4_242;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

const why = (level: ReadLevel) => strings[`${level.passage}-why`];

forEachBand(activity.bands, (band: Band) => {
  test('reads the story aloud, says why, and moves on when the child is ready', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expectInstructionSpoken(page, strings.instruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);
    await page.locator('[data-action="read"]').click();
    await expect.poll(() => spokenIds(page), { timeout: 15_000 }).toContain(strings[`${level.passage}-3`].id);

    await page.locator('[data-choice="x"]').click();
    await expect(page.locator('[data-choice="x"]')).toHaveAttribute('data-tried', 'true');
    await expect.poll(() => spokenIds(page)).toContain(feedback.tryAnother.id);

    await page.locator('[data-choice="a"]').click();
    await expect(page.locator('[data-choice="a"]')).toHaveAttribute('data-answer', 'true');
    await expect(page.locator('.rf-why')).toHaveText(why(level).text);
    await expect.poll(() => spokenIds(page)).toContain(why(level).id);
    await saveBandScreenshot(page, band, activity.id, 'why');
    await page.locator('[data-action="next"]').click();
    await expect(page.locator('.wk-activity-stage[data-resting="true"]')).toBeVisible();
  });

  test('can be played with the keyboard alone', async () => {
    const { max } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED + 1, difficulty: max });
    const { page } = launched;
    await expect(page.locator('.rf-question')).toHaveAttribute('data-question', '1/2');
    await tabTo(page, '[data-choice="a"]');
    await page.keyboard.press('Enter');
    await tabTo(page, '[data-action="next"]');
    await page.keyboard.press('Enter');
    await expect(page.locator('.rf-question')).toHaveAttribute('data-question', '2/2');
    await tabTo(page, '[data-choice="a"]');
    await page.keyboard.press('Enter');
    await tabTo(page, '[data-action="next"]');
    await page.keyboard.press('Enter');
    await expect(page.locator('.wk-activity-stage[data-resting="true"]')).toBeVisible();
  });

  test('fits the longest stories at both review sizes and the smallest window', async () => {
    const { max } = rangeOf(activity, band);
    await expectTargetsFit(
      {
        activity,
        band,
        seed: SEED,
        difficulty: max,
        targets: ['[data-choice]', '[data-action="read"]'],
        ready: (page) => expect(page.locator('[data-choice]')).toHaveCount(3),
        smallest: true,
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

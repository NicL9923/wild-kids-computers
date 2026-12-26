import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import type { Band } from '../../src/core/bands.ts';
import { numberHandle } from '../../src/core/strings/shared/index.ts';
import activity from '../../src/features/early-learning/activities/share-it-out/activity.ts';
import { generateLevel, shareKey } from '../../src/features/early-learning/activities/share-it-out/level.ts';
import { strings } from '../../src/features/early-learning/activities/share-it-out/strings.ts';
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

forEachBand(activity.bands, (band: Band) => {
  test('deals one to each plate, and the right share ends the round', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expectInstructionSpoken(page, strings.share);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);
    await page.locator('[data-action="deal"]').click();
    await expect(page.locator('.share-plate img')).toHaveCount(level.groups);
    await expect.poll(() => spokenIds(page)).toContain(numberHandle(level.groups).id);
    await page.locator(`[data-choice="${String(level.answer)}"]`).click();
    await expect(page.locator(`[data-choice="${String(level.answer)}"]`)).toHaveAttribute('data-answer', 'true');
    await expect.poll(() => spokenIds(page)).toContain(numberHandle(level.total).id);
  });

  if (band === 'band-9-12') {
    test('asks for what is left over at the top, and works with the keyboard alone', async () => {
      const { max } = rangeOf(activity, band);
      launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: max });
      const { page } = launched;
      const level = generateLevel(roundSeed(SEED, 0), max, band);
      const right = `[data-choice="${shareKey({ each: level.answer, left: level.left })}"]`;

      await expect(page.locator('.share-plate')).toHaveCount(0);
      await saveBandScreenshot(page, band, activity.id, 'remainder');
      await expectAccessible(page);
      await tabTo(page, right);
      await page.keyboard.press('Enter');
      await expect(page.locator(right)).toHaveAttribute('data-answer', 'true');
      await expect(page.locator('.share-plate')).toHaveCount(level.groups);
    });
  } else {
    test('shows both the plates and the division sentence at the top of 6-8', async () => {
      const { max } = rangeOf(activity, band);
      launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: max });
      const { page } = launched;
      const level = generateLevel(roundSeed(SEED, 0), max, band);
      const right = `[data-choice="${String(level.answer)}"]`;

      await expect(page.locator('.share-plate')).toHaveCount(level.groups);
      await expect(page.locator('.math-sentence')).toBeVisible();
      await expectAccessible(page);
      await tabTo(page, right);
      await page.keyboard.press('Enter');
      await expect(page.locator(right)).toHaveAttribute('data-answer', 'true');
    });
  }

  test('fits the largest share with things at both review sizes and the smallest window', async () => {
    await expectTargetsFit(
      {
        activity,
        band,
        seed: SEED,
        difficulty: band === 'band-9-12' ? 5 : rangeOf(activity, band).max,
        targets: ['[data-choice]', '[data-action="deal"]'],
        ready: (page) => expect(page.locator('[data-choice]')).toHaveCount(4),
        smallest: true,
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

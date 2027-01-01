import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import type { Band } from '../../src/core/bands.ts';
import activity from '../../src/features/early-learning/activities/story-problems/activity.ts';
import { generateLevel } from '../../src/features/early-learning/activities/story-problems/level.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { forEachBand, openActivity, saveBandScreenshot, spokenIds } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { expectTargetsFit, rangeOf } from '../support/reading.ts';

const SEED = 4_242;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band: Band) => {
  test('solves a spoken story problem with a full-stage illustrated scene', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    // Every round speaks a story specific to its setting (not generic box wording).
    await expect.poll(async () => (await spokenIds(page)).some((id) => id.startsWith('story-problems.'))).toBe(true);
    await expect(page.locator('.stp-picture')).toBeVisible();
    await expect(page.locator('.stp-scene-art')).toBeVisible();
    await expect(page.locator('.stp-stage')).toHaveAttribute('data-setting', level.setting);
    await expect(page.locator('.stp-stage')).toHaveAttribute('data-mode', level.mode);

    if (band === 'band-3-5') {
      // Ages 3 to 5 see only the picture and choices: no equation, operators, labels, or '+' counter.
      await expect(page.locator('.stp-diagram')).toHaveCount(0);
      await expect(page.locator('.stp-bar-label')).toHaveCount(0);
      await expect(page.locator('.stp-chain-op')).toHaveCount(0);
      await expect(page.locator('[data-action="add-counter"]')).toHaveCount(0);

      // Small-number objects are large and easy to count (at least 64 px at 1280 by 800).
      const minObjectPx = await page.locator('.stp-item-emoji').evaluateAll((elements) =>
        Math.min(
          ...elements.map((element) => {
            const rect = element.getBoundingClientRect();
            return Math.min(rect.width, rect.height);
          }),
        ),
      );
      expect(minObjectPx).toBeGreaterThanOrEqual(64);
    } else {
      await expect(page.locator('.stp-diagram')).toBeVisible();
    }

    // Replaying the instruction replays the short scene motion.
    await expect(page.locator('.stp-picture')).toHaveAttribute('data-motion-run', '0');
    await page.locator('[data-control="replay"]').click();
    await expect(page.locator('.stp-picture')).toHaveAttribute('data-motion-run', '1');
    await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));

    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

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
        targets: ['[data-choice]'],
        ready: (page) => expect(page.locator('[data-choice]').first()).toBeVisible(),
        smallest: true,
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

test('hides unknown start behind a setting prop until answered and aligns compare rows one to one', async () => {
  // Difficulty 7 is always start-joined at band-6-8.
  launched = await openActivity({ activity: activity.id, band: 'band-6-8', seed: SEED, difficulty: 7 });
  const { page } = launched;
  const level = generateLevel(roundSeed(SEED, 0), 7, 'band-6-8');
  expect(level.mode).toBe('start-joined');

  await expect(page.locator('.stp-hiding-prop')).toBeVisible();
  await expect(page.locator('.stp-item[data-role="revealed"]')).toHaveCount(0);
  await page.locator(`[data-choice="${String(level.answer)}"]`).click();
  await expect(page.locator('.stp-hiding-prop')).toHaveCount(0);
  await expect(page.locator('.stp-blank')).toHaveAttribute('data-filled', 'true');
  await launched.close();
  launched = undefined;

  // Difficulty 4 is always compare at band-6-8.
  launched = await openActivity({ activity: activity.id, band: 'band-6-8', seed: SEED, difficulty: 4 });
  const comparePage = launched.page;
  const compareLevel = generateLevel(roundSeed(SEED, 0), 4, 'band-6-8');
  expect(compareLevel.mode).toBe('compare');

  await expect(comparePage.locator('.stp-compare-kid')).toHaveCount(2);
  await comparePage.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
  const topLefts = await comparePage
    .locator('.stp-item[data-role="compare-top"]')
    .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().left)));
  const botLefts = await comparePage
    .locator('.stp-item[data-role="compare-bottom"]')
    .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().left)));
  expect(topLefts).toHaveLength(compareLevel.first);
  expect(botLefts).toHaveLength(compareLevel.second);
  for (let i = 0; i < botLefts.length; i++) {
    expect(Math.abs((topLefts[i] ?? 0) - (botLefts[i] ?? 0))).toBeLessThanOrEqual(2);
  }
});

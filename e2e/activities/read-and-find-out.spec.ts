import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import type { Band } from '../../src/core/bands.ts';
import { documentNames } from '../../src/core/platform/names.ts';
import { progressDocument } from '../../src/core/storage/schemas.ts';
import { feedback } from '../../src/core/strings/shared/index.ts';
import activity from '../../src/features/early-learning/activities/read-and-find-out/activity.ts';
import { generateLevel, type ReadLevel } from '../../src/features/early-learning/activities/read-and-find-out/level.ts';
import { strings } from '../../src/features/early-learning/activities/read-and-find-out/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import {
  expectInstructionSpoken,
  forEachBand,
  goToActivity,
  openActivity,
  resizeWindow,
  saveBandScreenshot,
  spokenIds,
} from '../support/activity.ts';
import { FIXTURE_PROFILE, launchApp, type LaunchedApp } from '../support/launchApp.ts';
import { expectTargetsFit, rangeOf, tabTo } from '../support/reading.ts';

const SEED = 4_242;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

const table = strings as Record<string, { readonly id: string; readonly text: string }>;
const lookup = (key: string) => {
  const entry = table[key];
  if (entry === undefined) throw new Error(`Missing string ${key}`);
  return entry;
};
const why = (level: ReadLevel) => lookup(`${level.passage}-why`);

forEachBand(activity.bands, (band: Band) => {
  test('reads the story aloud, says why, and moves on when the child is ready', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expectInstructionSpoken(page, strings.instruction);
    await expect(page.locator('.rf-stage')).toBeVisible();
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);
    await page.locator('[data-action="read"]').click();
    await expect.poll(() => spokenIds(page), { timeout: 15_000 }).toContain(lookup(`${level.passage}-3`).id);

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
    const level = generateLevel(roundSeed(SEED + 1, 0), max, band);
    const total = level.order2 === undefined ? 1 : 2;
    await expect(page.locator('.rf-question')).toHaveAttribute('data-question', `1/${String(total)}`);
    for (let step = 0; step < total; step += 1) {
      await expect(page.locator('.rf-question')).toHaveAttribute(
        'data-question',
        `${String(step + 1)}/${String(total)}`,
      );
      await tabTo(page, '[data-choice="a"]');
      await page.keyboard.press('Enter');
      await tabTo(page, '[data-action="next"]');
      await page.keyboard.press('Enter');
    }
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

async function openGrownPastLevel(difficulty: 7 | 8): Promise<LaunchedApp> {
  const progress = {
    ...progressDocument.defaults(),
    activities: {
      [activity.id]: {
        difficulty,
        hadCleanRound: true,
        daysPracticed: ['2026-11-10', '2026-11-11'],
        recentRounds: [],
        secured: { lookBand: 'band-9-12' as const, level: 6 },
      },
    },
  };
  const opened = await launchApp(
    { band: 'band-9-12', seed: SEED, difficulty, activity: activity.id },
    { documents: { [documentNames.progress(FIXTURE_PROFILE.id)]: JSON.stringify(progress) } },
  );
  await resizeWindow(opened, { width: 1280, height: 800 });
  await goToActivity(opened.page, activity.id);
  await expect(opened.page.locator(`[data-activity="${activity.id}"] .wk-activity-stage`)).toBeVisible();
  return opened;
}

test('shows longer texts at level 7 and two disagreeing views at level 8', async () => {
  launched = await openGrownPastLevel(7);
  const { page } = launched;
  await expect(page.locator('.rf-stage')).toHaveAttribute('data-kind', 'extended');
  await expect(page.locator('.rf-question')).toHaveAttribute('data-question', '1/3');
  await saveBandScreenshot(page, 'band-9-12', `${activity.id}-extended`);
  await expectAccessible(page);
  await launched.close();
  launched = undefined;

  launched = await openGrownPastLevel(8);
  const debatePage = launched.page;
  await expect(debatePage.locator('.rf-stage')).toHaveAttribute('data-kind', 'debate');
  await expect(debatePage.locator('.rf-debate-card')).toHaveCount(2);
  await expect(debatePage.locator('.rf-question')).toHaveAttribute('data-question', '1/2');
  await saveBandScreenshot(debatePage, 'band-9-12', `${activity.id}-debate`);
  await expectAccessible(debatePage);
});

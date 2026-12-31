import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import activity from '../../src/features/toy-desktop/lessons/teach-the-sorter/activity.ts';
import { generateLevel } from '../../src/features/toy-desktop/lessons/teach-the-sorter/level.ts';
import { ITEMS } from '../../src/features/toy-desktop/lessons/teach-the-sorter/model.ts';
import { strings } from '../../src/features/toy-desktop/lessons/teach-the-sorter/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { rangeOf } from '../support/reading.ts';
import { clickCenter, saveReviewScreenshot } from '../support/toyDesktop.ts';

const SEED = 5_101;
let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('@click-to-place sorts examples, sees the real miss, adds missing examples, and finishes the round', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);
    if (level.mode !== 'teach') throw new Error('Expected teach mode at min difficulty.');

    await expectInstructionSpoken(page, strings.instruction);
    await saveReviewScreenshot(page, band, activity.id);
    await expectAccessible(page);

    for (const id of level.starter) {
      const box = ITEMS[id].label;
      await clickCenter(page, page.locator(`[data-item="${id}"]`));
      await clickCenter(page, page.locator(`[data-box="${box}"]`));
      await expect(page.locator(`[data-placed="${box}"][data-item="${id}"]`)).toBeVisible();
    }

    await clickCenter(page, page.locator('[data-action="let-it-try"]'));
    await expect(page.locator('[data-testid="tts-diagnosis"]')).toBeVisible();
    await expect(page.locator('[data-result-item][data-correct="false"]').first()).toBeVisible();
    await saveReviewScreenshot(page, band, `${activity.id}-miss`);

    await clickCenter(page, page.locator('[data-action="add-more"]'));
    for (const id of level.extras) {
      const box = ITEMS[id].label;
      await clickCenter(page, page.locator(`[data-item="${id}"]`));
      await clickCenter(page, page.locator(`[data-box="${box}"]`));
    }

    await clickCenter(page, page.locator('[data-action="let-it-try"]'));
    await expect(page.locator('[data-testid="tts-diagnosis"]')).toHaveAttribute('data-kind', 'all-right');

    // Shell moves into round 2 after the pause.
    const next = generateLevel(roundSeed(SEED, 1), min, band);
    if (next.mode !== 'teach') throw new Error('Expected teach mode in round 2.');
    await expect(page.locator('[data-testid="tts-tray"]')).toBeVisible();
    await expect(page.locator('[data-result-item]')).toHaveCount(0);
    await expect(page.locator(`[data-item="${next.starter[0] ?? ''}"]`)).toBeVisible();
  });
});

test('compares two training sets at 9-12 level 6, predicts first, and identifies what was left out', async () => {
  launched = await openActivity({ activity: activity.id, band: 'band-9-12', seed: SEED, difficulty: 6 });
  const { page } = launched;
  const level = generateLevel(roundSeed(SEED, 0), 6, 'band-9-12');
  if (level.mode !== 'compare') throw new Error('Expected compare mode at 9-12 difficulty 6.');

  await expectInstructionSpoken(page, strings.compareGuessInstruction);
  await saveReviewScreenshot(page, 'band-9-12', `${activity.id}-compare`);
  await expectAccessible(page);

  await clickCenter(page, page.locator('[data-guess-sorter="A"]'));
  await expect(page.locator('[data-sorter-results="A"]')).toBeVisible();
  await expect(page.locator('[data-sorter-results="B"]')).toBeVisible();
  await clickCenter(page, page.locator(`[data-missing-choice="${level.answer}"]`));
  await expect(page.locator('[data-compare-phase="guess"]')).toBeVisible();
});

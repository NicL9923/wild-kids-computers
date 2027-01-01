import { expect, test, type Page } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/early-learning/activities/word-parts/activity.ts';
import { generateLevel, type WordPartsLevel } from '../../src/features/early-learning/activities/word-parts/level.ts';
import { clueHandle, strings, wordHandle } from '../../src/features/early-learning/activities/word-parts/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import {
  expectInstructionSpoken,
  forEachBand,
  openActivity,
  saveBandScreenshot,
  secondLevel,
  spokenIds,
} from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { expectTargetsFit, rangeOf } from '../support/reading.ts';

const SEED = 4_242;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

async function expectRoundShows(page: Page, level: WordPartsLevel): Promise<void> {
  await expect(page.locator('[data-word]')).toHaveAttribute('data-word', level.word);
  await expect(page.locator('[data-tile]')).toHaveCount(level.tiles.length);
  if (level.mode === 'split') {
    await expect(page.locator('[data-box]')).toHaveCount(3);
  } else {
    await expect(page.locator('[data-base]')).toHaveText(level.base);
  }
}

forEachBand(activity.bands, (band) => {
  test('@click-to-place clicks an affix tile and places it into the word slot', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);
    if (level.mode === 'split') throw new Error('Expected affix mode at band min');
    const right = level.tiles.find((tile) => tile.value === level.affix);
    const wrong = level.tiles.find((tile) => tile.value !== level.affix);
    if (right === undefined || wrong === undefined) throw new Error('Expected right and wrong tiles');

    await expectRoundShows(page, level);
    await expectInstructionSpoken(page, strings.instruction);
    await expect.poll(() => spokenIds(page)).toContain(clueHandle(level.word).id);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    await page.locator(`[data-tile="${wrong.id}"]`).click();
    await page.locator('[data-box="0"]').click();
    await expect.poll(() => spokenIds(page)).toContain(feedback.tryAnother.id);
    await expect(page.locator('[data-box="0"]')).toHaveAttribute('data-filled', 'false');

    await page.locator(`[data-tile="${right.id}"]`).click();
    await expect(page.locator(`[data-tile="${right.id}"]`)).toHaveAttribute('data-carried', 'true');
    await page.locator('[data-box="0"]').click();
    await expect(page.locator('[data-box="0"]')).toHaveText(level.affix);
    await expect.poll(() => spokenIds(page)).toContain(wordHandle(level.word).id);
    await saveBandScreenshot(page, band, `${activity.id}-answered`);
    await expectRoundShows(page, secondLevel(activity, SEED, min, band));
  });

  test('fits the hardest round of the band at every review size', async () => {
    const { max } = rangeOf(activity, band);
    const level = generateLevel(roundSeed(SEED, 0), max, band);
    await expectTargetsFit(
      {
        activity,
        band,
        seed: SEED,
        difficulty: max,
        targets: ['[data-tile]', '[data-box="0"]'],
        ready: (page) => expectRoundShows(page, level),
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

test('splits long words into three parts at band-9-12 difficulty 3 and builds Greek/Latin roots at difficulty 5', async () => {
  launched = await openActivity({ activity: activity.id, band: 'band-9-12', seed: SEED, difficulty: 3 });
  const { page } = launched;
  const splitLevel = generateLevel(roundSeed(SEED, 0), 3, 'band-9-12');
  if (splitLevel.mode !== 'split') throw new Error('Expected split mode at difficulty 3');
  await expectRoundShows(page, splitLevel);
  await expectInstructionSpoken(page, strings.splitInstruction);
  await saveBandScreenshot(page, 'band-9-12', `${activity.id}-split`);
  await expectAccessible(page);
  for (const [index, part] of splitLevel.parts.entries()) {
    const tile = splitLevel.tiles.find((each) => each.value === part);
    if (tile === undefined) throw new Error(`Missing tile ${part}`);
    await page.locator(`[data-tile="${tile.id}"]`).click();
    await page.locator(`[data-box="${String(index)}"]`).click();
    await expect(page.locator(`[data-box="${String(index)}"]`)).toHaveText(part);
  }
  await expect(page.locator('.wk-feedback-mark[data-kind="correct"]')).toBeVisible();
  await launched.close();
  launched = undefined;

  launched = await openActivity({ activity: activity.id, band: 'band-9-12', seed: SEED, difficulty: 5 });
  const rootPage = launched.page;
  const rootLevel = generateLevel(roundSeed(SEED, 0), 5, 'band-9-12');
  if (rootLevel.mode !== 'root') throw new Error('Expected root mode at difficulty 5');
  await expectRoundShows(rootPage, rootLevel);
  await expectInstructionSpoken(rootPage, strings.rootInstruction);
  await saveBandScreenshot(rootPage, 'band-9-12', `${activity.id}-roots`);
  await expectAccessible(rootPage);
  const rightTile = rootLevel.tiles.find((each) => each.value === rootLevel.affix);
  if (rightTile === undefined) throw new Error('Missing right root tile');
  await rootPage.locator(`[data-tile="${rightTile.id}"]`).click();
  await rootPage.locator('[data-box="0"]').click();
  await expect(rootPage.locator('[data-box="0"]')).toHaveText(rootLevel.affix);
});

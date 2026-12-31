import { expect, test, type Page } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import activity from '../../src/features/early-learning/activities/spell-more-words/activity.ts';
import {
  generateLevel,
  type SpellMoreWordsLevel,
  type SpellTile,
} from '../../src/features/early-learning/activities/spell-more-words/level.ts';
import { strings, wordHandle } from '../../src/features/early-learning/activities/spell-more-words/strings.ts';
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

function tilesInOrder(level: SpellMoreWordsLevel): SpellTile[] {
  const used = new Set<string>();
  return level.answers.map((part) => {
    const tile = level.tiles.find((each) => each.value === part && !used.has(each.id));
    if (tile === undefined) throw new Error(`Missing tile for ${part}`);
    used.add(tile.id);
    return tile;
  });
}

async function expectRoundShows(page: Page, level: SpellMoreWordsLevel): Promise<void> {
  await expect(page.locator('[data-word]')).toHaveAttribute('data-word', level.word);
  await expect(page.locator('[data-box]')).toHaveCount(level.answers.length);
  await expect(page.locator('[data-tile]')).toHaveCount(level.tiles.length);
}

forEachBand(activity.bands, (band) => {
  test('@click-to-place builds an extended-grapheme word and a two-syllable word', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expectRoundShows(page, level);
    await expectInstructionSpoken(page, strings.instruction);
    await expect.poll(() => spokenIds(page)).toContain(wordHandle(level.word).id);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    for (const [index, tile] of tilesInOrder(level).entries()) {
      await page.locator(`[data-tile="${tile.id}"]`).click();
      await expect(page.locator(`[data-tile="${tile.id}"]`)).toHaveAttribute('data-carried', 'true');
      await page.locator(`[data-box="${String(index)}"]`).click();
      await expect(page.locator(`[data-box="${String(index)}"]`)).toHaveText(tile.value);
    }
    await expect(page.locator('.wk-feedback-mark[data-kind="correct"]')).toBeVisible();
    await saveBandScreenshot(page, band, `${activity.id}-built`);
    await expectRoundShows(page, secondLevel(activity, SEED, min, band));

    await launched.close();
    launched = undefined;

    // Also test two-syllable mode at difficulty 6.
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: 6 });
    const sylPage = launched.page;
    const sylLevel = generateLevel(roundSeed(SEED, 0), 6, band);
    await expectRoundShows(sylPage, sylLevel);
    await expectInstructionSpoken(sylPage, strings.syllableInstruction);
    await saveBandScreenshot(sylPage, band, `${activity.id}-syllables`);
    await expectAccessible(sylPage);
    for (const [index, tile] of tilesInOrder(sylLevel).entries()) {
      await sylPage.locator(`[data-tile="${tile.id}"]`).click();
      await sylPage.locator(`[data-box="${String(index)}"]`).click();
      await expect(sylPage.locator(`[data-box="${String(index)}"]`)).toHaveText(tile.value);
    }
    await expect(sylPage.locator('.wk-feedback-mark[data-kind="correct"]')).toBeVisible();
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
        targets: ['[data-tile]', '[data-box]', '[data-control="hear"]'],
        ready: (page) => expectRoundShows(page, level),
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

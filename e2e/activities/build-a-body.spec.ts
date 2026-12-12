import { expect, test, type Page } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/my-body/activities/build-a-body/activity.ts';
import { generateLevel, openSlot } from '../../src/features/my-body/activities/build-a-body/level.ts';
import { strings } from '../../src/features/my-body/activities/build-a-body/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import {
  centerOf,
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

const board = (page: Page) => page.locator('.bb-board');

forEachBand(activity.bands, (band) => {
  test('click to place: picks up each part and puts it where it belongs', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);
    const next = generateLevel(roundSeed(SEED, 1), min, band);

    await expect(page.locator('[data-piece]')).toHaveCount(level.pieces.length);
    await expect(board(page)).toHaveAttribute('data-placed', '0');
    await expectInstructionSpoken(page, strings.instruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    const [first] = level.pieces;
    if (first === undefined) throw new Error('A body has a part');
    const wrong = level.slots.find((slot) => slot.kind !== first.kind);
    if (wrong === undefined) throw new Error('A body has a place of another kind');
    const picked = await centerOf(page, `[data-piece="${first.id}"]`);
    await page.mouse.click(picked.x, picked.y);
    await expect(page.locator(`[data-piece="${first.id}"]`)).toHaveAttribute('data-carried', 'true');
    const wrongAt = await centerOf(page, `[data-place="${wrong.id}"]`);
    await page.mouse.click(wrongAt.x, wrongAt.y);
    await expect(page.locator(`[data-piece="${first.id}"]`)).toHaveAttribute('data-carried', 'false');
    await expect(board(page)).toHaveAttribute('data-placed', '0');
    await expect.poll(() => spokenIds(page)).toContain(feedback.goesSomewhereElse.id);

    const filled = new Set<string>();
    for (const [index, piece] of level.pieces.entries()) {
      const slot = openSlot(level, piece.id, filled);
      if (slot === undefined) throw new Error(`No open place for ${piece.id}`);
      const from = await centerOf(page, `[data-piece="${piece.id}"]`);
      await page.mouse.click(from.x, from.y);
      await expect(page.locator(`[data-piece="${piece.id}"]`)).toHaveAttribute('data-carried', 'true');
      const to = await centerOf(page, `[data-place="${slot}"]`);
      await page.mouse.click(to.x, to.y);
      filled.add(slot);
      await expect(board(page)).toHaveAttribute('data-placed', String(index + 1));
    }
    await saveBandScreenshot(page, band, `${activity.id}-built`);
    await expect(board(page)).toHaveAttribute('data-placed', '0');
    await expect(page.locator('[data-piece]')).toHaveCount(next.pieces.length);
  });

  test('places each part with the keyboard alone', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED + 2, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED + 2, 0), min, band);
    const filled = new Set<string>();
    for (const [index, piece] of level.pieces.entries()) {
      const slot = openSlot(level, piece.id, filled);
      if (slot === undefined) throw new Error(`No open place for ${piece.id}`);
      const button = page.locator(`[data-piece="${piece.id}"]`);
      await tabTo(page, `[data-piece="${piece.id}"]`);
      await page.keyboard.press('Enter');
      await expect(button).toHaveAttribute('data-carried', 'true');
      const home = page.locator(`[data-place="${slot}"]`);
      for (let presses = 0; presses < level.slots.length; presses += 1) {
        if ((await home.getAttribute('data-carry-over')) === 'true') break;
        await page.keyboard.press('ArrowRight');
      }
      await expect(home).toHaveAttribute('data-carry-over', 'true');
      await page.keyboard.press('Enter');
      filled.add(slot);
      await expect(board(page)).toHaveAttribute('data-placed', String(index + 1));
    }
  });

  test('fits the hardest round of the band at both review sizes', async () => {
    const { max } = rangeOf(activity, band);
    const level = generateLevel(roundSeed(SEED, 0), max, band);
    await expectTargetsFit(
      {
        activity,
        band,
        seed: SEED,
        difficulty: max,
        targets: ['[data-piece]', '[data-place]'],
        ready: async (page) => {
          await expect(page.locator('[data-piece]')).toHaveCount(level.pieces.length);
          await expect(page.locator('[data-place]')).toHaveCount(level.slots.length);
        },
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

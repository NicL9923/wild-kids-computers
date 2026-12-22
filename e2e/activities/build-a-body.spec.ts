import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import activity from '../../src/features/early-learning/activities/build-a-body/activity.ts';
import { generateLevel } from '../../src/features/early-learning/activities/build-a-body/level.ts';
import type { PlaceId } from '../../src/features/early-learning/activities/build-a-body/places.ts';
import { strings } from '../../src/features/early-learning/activities/build-a-body/strings.ts';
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
import { carryWithKeys, dragTo } from '../support/sorting.ts';

const SEED = 4_242;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

const piece = (id: PlaceId) => `[data-piece="${id}"]`;
const place = (id: PlaceId) => `[data-place="${id}"]`;
const drawn = (id: PlaceId) => `g[data-part="${id}"]`;

forEachBand(activity.bands, (band) => {
  test('@click-to-place builds the whole body, and a part in the wrong place goes home', async () => {
    const { max } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: max });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), max, band);

    await expectInstructionSpoken(page, strings.instruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    await page.locator(piece('head')).click();
    await expect.poll(() => spokenIds(page)).toContain(strings.head.id);
    await page.locator(place('leg-left')).click();
    await expect(page.locator(piece('head'))).toBeVisible();
    await expect(page.locator(drawn('leg-left'))).toHaveAttribute('data-filled', 'false');

    for (const { id } of level.pieces) {
      await page.locator(piece(id)).click();
      await page.locator(place(id)).click();
      await expect(page.locator(drawn(id))).toHaveAttribute('data-filled', 'true');
    }
    await expect.poll(() => spokenIds(page)).toContain(strings.done.id);
    const next = generateLevel(roundSeed(SEED, 1), max, band);
    await expect(page.locator('[data-piece]')).toHaveCount(next.pieces.length);
  });

  test('takes a dragged part, and one carried with the keyboard', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;

    await dragTo(page, piece('head'), place('head'));
    await expect(page.locator(drawn('head'))).toHaveAttribute('data-filled', 'true');

    // The legs' places come first in Tab order, so the pick-up lands on the leg's own.
    await tabTo(page, piece('leg-left'));
    await carryWithKeys(page, 0);
    await expect(page.locator(drawn('leg-left'))).toHaveAttribute('data-filled', 'true');
  });
});

test('every part is large and on screen at each review size', async () => {
  await expectTargetsFit(
    {
      activity,
      band: 'band-3-5',
      seed: SEED,
      difficulty: rangeOf(activity, 'band-3-5').max,
      targets: ['.build-piece', '.build-place'],
      ready: async (page) => expect(page.locator('.build-board')).toBeVisible(),
    },
    (app) => {
      launched = app;
    },
  );
});

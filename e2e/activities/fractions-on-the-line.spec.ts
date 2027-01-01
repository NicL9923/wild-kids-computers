import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import activity from '../../src/features/early-learning/activities/fractions-on-the-line/activity.ts';
import {
  generateLevel,
  lineFractionKey,
} from '../../src/features/early-learning/activities/fractions-on-the-line/level.ts';
import { strings } from '../../src/features/early-learning/activities/fractions-on-the-line/strings.ts';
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
import { settle } from '../support/logic.ts';
import { expectTargetsFit, rangeOf, tabTo } from '../support/reading.ts';

const SEED = 4_242;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('places the asked fraction on the number line', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expectInstructionSpoken(page, level.mode === 'read' ? strings.atArrow : strings.findMark);
    await expectAccessible(page);
    await saveBandScreenshot(page, band, activity.id);

    if (level.mode === 'place') {
      await tabTo(page, `.line-spot[data-mark="${String(level.target)}"]`);
      await page.keyboard.press('Enter');
      await expect(page.locator(`.line-spot[data-mark="${String(level.target)}"]`)).toHaveAttribute(
        'data-answer',
        'true',
      );
    } else {
      await page.locator(`[data-choice="${lineFractionKey(level.answer)}"]`).click();
      await expect(page.locator(`[data-choice="${lineFractionKey(level.answer)}"]`)).toHaveAttribute(
        'data-answer',
        'true',
      );
    }
    await expect(page.locator('.wk-feedback-mark[data-kind="correct"]')).toBeVisible();
    await settle(page);
    const next = secondLevel(activity, SEED, min, band);
    await expect(page.locator(next.mode === 'place' ? '.line-spot' : '[data-choice]').first()).toBeVisible();
  });

  if (band === 'band-9-12') {
    test('compares two fractions on two lines', async () => {
      launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: 7 });
      const { page } = launched;
      const level = generateLevel(roundSeed(SEED, 0), 7, band);

      await expectInstructionSpoken(page, strings.whichGreater);
      await expectAccessible(page);
      await saveBandScreenshot(page, band, activity.id, 'compare');

      // The child compares by eye, so 0 and 2 must sit at the same place on both lines.
      const lines = await page
        .locator('.fol-line-board')
        .evaluateAll((boards) =>
          boards.map((board) => board.getBoundingClientRect()).map(({ x, width }) => ({ x, width })),
        );
      expect(lines).toHaveLength(2);
      expect(lines[0]).toEqual(lines[1]);

      await page.locator(`[data-choice="${lineFractionKey(level.answer)}"]`).click();
      await expect(page.locator(`[data-choice="${lineFractionKey(level.answer)}"]`)).toHaveAttribute(
        'data-answer',
        'true',
      );
      await expect.poll(() => spokenIds(page)).toContain(strings.isGreater.id);
    });
  }

  test('fits targets at every review size', async () => {
    const { max } = rangeOf(activity, band);
    const level = generateLevel(roundSeed(SEED, 0), max, band);
    const targetSelector = level.mode === 'place' || level.mode === 'jump' ? '.line-spot' : '[data-choice]';
    await expectTargetsFit(
      {
        activity,
        band,
        seed: SEED,
        difficulty: max,
        targets: [targetSelector],
        ready: (page) => expect(page.locator(targetSelector).first()).toBeVisible(),
        smallest: true,
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

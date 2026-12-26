import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { drawRound, questionOf } from '../../src/core/activityKit/roundDraw.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import activity from '../../src/features/early-learning/activities/find-the-part/activity.ts';
import { generateLevel } from '../../src/features/early-learning/activities/find-the-part/level.ts';
import { strings } from '../../src/features/early-learning/activities/find-the-part/strings.ts';
import { answers, REGIONS } from '../../src/features/early-learning/activities/find-the-part/views.ts';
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

const part = (name: string) => `[data-part="${name}"]`;

forEachBand(activity.bands, (band) => {
  test('asks for three parts, names a wrong touch, and goes on to the next round', async () => {
    const { max } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: max });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), max, band);
    const [first] = level.targets;
    if (first === undefined) throw new Error('The round has no question.');

    await expectInstructionSpoken(page, strings[`ask-${first}`]);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    const other = REGIONS[level.view].find((region) => !answers(first, region.part));
    if (other === undefined) throw new Error('Every place answers.');
    await page.locator(part(other.part)).first().click();
    await expect.poll(() => spokenIds(page)).toContain(strings[`that-${other.part}`].id);

    for (const [index, target] of level.targets.entries()) {
      await expect(page.locator('.body-board')).toHaveAttribute('data-asked', target);
      await page.locator(part(target)).first().click();
      await expect(page.locator(part(target)).first()).toHaveAttribute('data-found', 'true');
      await expect.poll(() => spokenIds(page)).toContain(feedback.yes.id);
      if (index < level.targets.length - 1) {
        await expect(page.locator('.body-board')).toHaveAttribute('data-progress', `${index + 2}/3`);
      }
    }
    await expect(page.locator('.wk-activity-stage')).toHaveAttribute('data-resting', 'true');
    const rounds = activity;
    if (rounds.kind !== 'rounds') throw new Error('Find the part is a rounds activity.');
    const next = drawRound({
      sessionSeed: SEED,
      round: 1,
      generate: (seed) => generateLevel(seed, max, band),
      keyOf: (each) => questionOf(rounds, each),
      asked: [questionOf(rounds, level)],
      canFollow: (candidate) => rounds.canFollow?.(level, candidate) ?? true,
    }).level;
    expect(next.targets[0]).not.toBe(level.targets.at(-1));
    await expect(page.locator('.body-board')).toHaveAttribute('data-asked', next.targets[0] ?? '');
  });

  test('is played with the keyboard alone', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const [first] = generateLevel(roundSeed(SEED, 0), min, band).targets;
    if (first === undefined) throw new Error('The round has no question.');
    // A pair, such as the feet, is one part at two places. Either answers.
    await tabTo(page, `${part(first)} >> nth=0`);
    await page.keyboard.press('Enter');
    await expect(page.locator('.body-board')).toHaveAttribute('data-progress', '2/3');
  });
});

test('every place to touch is large and on screen at each review size', async () => {
  await expectTargetsFit(
    {
      activity,
      band: 'band-3-5',
      seed: SEED,
      difficulty: rangeOf(activity, 'band-3-5').max,
      targets: ['.body-region'],
      ready: async (page) => expect(page.locator('.body-board')).toBeVisible(),
    },
    (app) => {
      launched = app;
    },
  );
});

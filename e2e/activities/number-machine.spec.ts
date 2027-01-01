import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import type { Band } from '../../src/core/bands.ts';
import activity from '../../src/features/early-learning/activities/number-machine/activity.ts';
import { generateLevel } from '../../src/features/early-learning/activities/number-machine/level.ts';
import { strings } from '../../src/features/early-learning/activities/number-machine/strings.ts';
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
  test('solves a number machine round and finishes cleanly', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    const expectedSpeech = level.mode === 'rule' ? strings.ruleInstruction.id : strings.outputInstruction.id;
    await expect.poll(() => spokenIds(page)).toContain(expectedSpeech);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    const answerKey = level.mode === 'rule' ? level.rule.id : String(level.askOutput);
    await page.locator(`[data-choice="${answerKey}"]`).click();
    await expect(page.locator(`[data-choice="${answerKey}"]`)).toHaveAttribute('data-answer', 'true');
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

import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import activity from '../../src/features/toy-desktop/lessons/person-or-computer/activity.ts';
import { CHAT_LINES, generateLevel } from '../../src/features/toy-desktop/lessons/person-or-computer/level.ts';
import { strings } from '../../src/features/toy-desktop/lessons/person-or-computer/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { expectInstructionSpoken, forEachBand, openActivity } from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { rangeOf } from '../support/reading.ts';
import { clickCenter, saveReviewScreenshot } from '../support/toyDesktop.ts';

const SEED = 6_202;
let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

forEachBand(activity.bands, (band) => {
  test('answers every chat line, checks the wrong fact, and finishes round 1 into round 2', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expectInstructionSpoken(page, strings.instruction);
    await saveReviewScreenshot(page, band, activity.id);
    await expectAccessible(page);

    for (const lineId of level.lines) {
      const line = CHAT_LINES.find((each) => each.id === lineId);
      if (line === undefined) throw new Error(`Unknown line ${lineId}`);
      await expect(page.locator(`[data-line="${lineId}"]`)).toBeVisible();
      await clickCenter(page, page.locator(`[data-choice="${line.kind}"]`));
      if (line.wrongFact) {
        await expect(page.locator('[data-note-kind="fact"]')).toBeVisible();
        await saveReviewScreenshot(page, band, `${activity.id}-check`);
      }
      await clickCenter(page, page.locator('[data-action="next"]'));
    }

    const roundTwo = generateLevel(roundSeed(SEED, 1), min, band);
    await expect(page.locator(`[data-line="${roundTwo.lines[0] ?? ''}"]`)).toBeVisible();
  });
});

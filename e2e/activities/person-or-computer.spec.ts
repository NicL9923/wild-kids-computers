import { expect, test } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import activity from '../../src/features/toy-desktop/lessons/person-or-computer/activity.ts';
import { findChatLine, generateLevel } from '../../src/features/toy-desktop/lessons/person-or-computer/level.ts';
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
  test('checks clues for Person, name-claim, wrong-fact chat program, and safety line into round 2', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expectInstructionSpoken(page, strings.instruction);
    await saveReviewScreenshot(page, band, activity.id);
    await expectAccessible(page);

    for (const lineId of level.lines) {
      const line = findChatLine(lineId);
      await expect(page.locator(`[data-line="${lineId}"]`)).toBeVisible();

      if (line.author === 'person') {
        await expect(page.locator('[data-clue="person-seen"]')).toBeVisible();
        await saveReviewScreenshot(page, band, `${activity.id}-person`);
      } else if (line.author === 'cant-tell' && line.claimsName !== null) {
        await expect(page.locator('[data-clue]')).toHaveCount(0);
        await saveReviewScreenshot(page, band, `${activity.id}-claim`);
      } else if (line.wrongFact) {
        await expect(page.locator('[data-window-kind="chat-program"]')).toBeVisible();
        await expect(page.locator('[data-clue="chat-program"]')).toBeVisible();
        await saveReviewScreenshot(page, band, `${activity.id}-wrong-fact`);
      }

      await clickCenter(page, page.locator(`[data-choice="${line.author}"]`));
      if (line.wrongFact) {
        await expect(page.locator('[data-note-kind="fact"]')).toBeVisible();
        await saveReviewScreenshot(page, band, `${activity.id}-check`);
      } else if (line.asksPrivate) {
        await expect(page.locator('[data-testid="poc-action-prompt"]')).toBeVisible();
        await clickCenter(page, page.locator('[data-choice="show"]'));
      }
      await clickCenter(page, page.locator('[data-action="next"]'));
    }

    const roundTwo = generateLevel(roundSeed(SEED, 1), min, band);
    await expect(page.locator(`[data-line="${roundTwo.lines[0] ?? ''}"]`)).toBeVisible();
  });
});

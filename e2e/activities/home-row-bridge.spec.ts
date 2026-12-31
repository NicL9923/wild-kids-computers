import { expect, test, type Page } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import activity from '../../src/features/computer-skills/activities/home-row-bridge/activity.ts';
import { generateLevel } from '../../src/features/computer-skills/activities/home-row-bridge/level.ts';
import { strings } from '../../src/features/computer-skills/activities/home-row-bridge/strings.ts';
import { codeFor } from '../../src/features/computer-skills/activities/typing-course/lessons.ts';
import { expectAccessible } from '../support/accessibility.ts';
import {
  expectInstructionSpoken,
  forEachBand,
  openActivity,
  REVIEW_SIZES,
  saveBandScreenshot,
  spokenIds,
} from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';

const SEED = 3_141;
let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

async function typeWord(page: Page, word: string): Promise<void> {
  for (const [index, char] of Array.from(word).entries()) {
    await page.keyboard.press(char === ' ' ? 'Space' : char);
    await expect(page.locator('.hrb-stage')).toHaveAttribute('data-typed', String(index + 1));
  }
}

forEachBand(activity.bands, (band) => {
  test('rests fingers on F and J, types all three prompts, and finishes the round', async () => {
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: 1 });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), 1, band);

    await expectInstructionSpoken(page, strings.restWarmup);
    await expect(page.locator(`[data-key="${codeFor('f')}"]`)).toHaveAttribute('data-mark', 'target');
    await expect(page.locator(`[data-key="${codeFor('j')}"]`)).toHaveAttribute('data-mark', 'target');
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    await page.locator('.hrb-word').focus();
    await page.keyboard.press('f');
    await expect(page.locator('[data-key-check="f"]')).toHaveAttribute('data-checked', 'true');
    await page.keyboard.press('j');
    await expect(page.locator('.hrb-stage')).toHaveAttribute('data-phase', 'type');

    for (const [index, wordKey] of level.words.entries()) {
      await expect(page.locator('.hrb-stage')).toHaveAttribute('data-word-index', String(index));
      await typeWord(page, strings[wordKey].text);
    }

    await expect.poll(() => spokenIds(page)).toContain(feedback.youDidIt.id);
  });

  test('types short home-row words with finger picture at both review sizes', async () => {
    for (const size of REVIEW_SIZES) {
      launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: 4, size });
      const { page } = launched;
      await expect(page.locator('.hrb-stage')).toHaveAttribute('data-phase', 'type');
      await expect(page.locator('.tc-hands')).toBeVisible();
      await expect(page.locator('.hrb-keyboard')).toBeInViewport({ ratio: 1 });
      await saveBandScreenshot(page, band, activity.id, `${String(size.width)}x${String(size.height)}`);
      await launched.close();
      launched = undefined;
    }
  });
});

import { expect, test, type Page } from '@playwright/test';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import activity from '../../src/features/early-learning/activities/short-stories/activity.ts';
import {
  generateLevel,
  type ShortStoriesLevel,
} from '../../src/features/early-learning/activities/short-stories/level.ts';
import { storyById } from '../../src/features/early-learning/activities/short-stories/stories.ts';
import { storyHandle, strings } from '../../src/features/early-learning/activities/short-stories/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import {
  expectInstructionSpoken,
  forEachBand,
  openActivity,
  saveBandScreenshot,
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

async function turnThroughStory(page: Page, level: ShortStoriesLevel): Promise<void> {
  const story = storyById(level.storyId);
  for (let index = 0; index < story.pages.length; index += 1) {
    await expect(page.locator('[data-page-sentence]')).toHaveText(story.pages[index]?.text ?? '');
    if (index < story.pages.length - 1) {
      await page.locator('[data-action="next-page"]').click();
    }
  }
}

forEachBand(activity.bands, (band) => {
  test('reads a decodable story page by page and answers its question', async () => {
    const { min } = rangeOf(activity, band);
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: min });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), min, band);

    await expectInstructionSpoken(page, strings.instruction);
    await expect(page.locator('[data-page-sentence]')).toBeVisible();
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    await turnThroughStory(page, level);
    await page.locator('[data-action="to-question"]').click();
    await expect(page.locator('[data-story-question]')).toBeVisible();
    await saveBandScreenshot(page, band, `${activity.id}-question`);

    await page.locator('[data-choice="a"]').click();
    await expect(page.locator('[data-choice="a"]')).toHaveAttribute('data-answer', 'true');
    await expect.poll(() => spokenIds(page)).toContain(storyHandle(`${level.storyId}-why`).id);
    await page.locator('[data-action="next"]').click();
    await expect(page.locator('.wk-activity-stage[data-resting="true"]')).toBeVisible();
  });

  test('@click-to-place orders story events and answers why on level 5', async () => {
    launched = await openActivity({ activity: activity.id, band, seed: SEED, difficulty: 5 });
    const { page } = launched;
    const level = generateLevel(roundSeed(SEED, 0), 5, band);

    await turnThroughStory(page, level);
    await page.locator('[data-action="to-order"]').click();
    await expect(page.locator('.ss-stage')).toHaveAttribute('data-phase', 'order');
    await saveBandScreenshot(page, band, `${activity.id}-order`);
    await expectAccessible(page);

    const expected = ['first', 'next', 'last'] as const;
    for (const [index, id] of expected.entries()) {
      await page.locator(`[data-tile="${id}"]`).click();
      await expect(page.locator(`[data-tile="${id}"]`)).toHaveAttribute('data-carried', 'true');
      await page.locator(`[data-place="${String(index)}"]`).click();
      await expect(page.locator(`[data-place="${String(index)}"]`)).toHaveAttribute('data-filled', 'true');
    }

    await expect(page.locator('.ss-stage')).toHaveAttribute('data-phase', 'question', { timeout: 10_000 });
    await page.locator('[data-choice="a"]').click();
    await expect(page.locator('[data-choice="a"]')).toHaveAttribute('data-answer', 'true');
    await page.locator('[data-action="next"]').click();
    await expect(page.locator('.wk-activity-stage[data-resting="true"]')).toBeVisible();
  });

  test('fits the hardest story at every review size', async () => {
    const { max } = rangeOf(activity, band);
    const level = generateLevel(roundSeed(SEED, 0), max, band);
    await expectTargetsFit(
      {
        activity,
        band,
        seed: SEED,
        difficulty: max,
        targets: ['[data-control="hear-page"]', '[data-action="next-page"]'],
        ready: (page) => expect(page.locator('.ss-stage')).toHaveAttribute('data-story', level.storyId),
      },
      (opened) => {
        launched = opened;
      },
    );
  });
});

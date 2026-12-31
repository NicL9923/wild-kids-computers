import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { ACTIVITY_PATH } from '../../src/activityShell/paths.ts';
import { HOME_PATH } from '../../src/app/paths.ts';
import { nextDifficulty } from '../../src/core/activityKit/difficulty.ts';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { drawRound, questionOf } from '../../src/core/activityKit/roundDraw.ts';
import { asContentBand, asLookBand } from '../../src/core/bands.ts';
import { documentNames } from '../../src/core/platform/names.ts';
import type { ActivityProgress, RoundOutcome, Settings } from '../../src/core/storage/schemas.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import countTheFlowers from '../../src/features/early-learning/activities/count-the-flowers/activity.ts';
import { strings as earlyFinish } from '../../src/features/early-learning/finish/strings.ts';
import { generateLevel as generateIsItReal } from '../../src/features/toy-desktop/lessons/is-it-real/level.ts';
import { savedProfiles } from '../shell/shellSupport.ts';
import { testQuery } from '../support/browserProfile.ts';
import { databaseWith, openTouchApp } from '../support/touchApp.ts';

const SEED = 4242;

async function startPhone(
  context: BrowserContext,
  page: Page,
  settings: Partial<Settings>,
  progress: Readonly<Record<string, ActivityProgress>> = {},
): Promise<void> {
  const profile = { id: 'e2e-child', avatarId: 'fox', colorId: 'sky', band: 'band-3-5' } as const;
  const saved = databaseWith({
    ...savedProfiles([profile], profile.id, settings),
    [documentNames.progress(profile.id)]: JSON.stringify({ version: 2, activities: progress }),
  });
  await openTouchApp(context, page, saved, `?${testQuery({ seed: SEED })}`);
  await expect(page.locator('.wk-home')).toBeVisible();
}

async function expectInsideViewport(locator: Locator, page: Page, captionTop?: number): Promise<void> {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  if (box === null) throw new Error(`Missing bounding box for ${String(locator)}`);
  const layout = await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }));
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(layout.width + 1);
  expect(box.y + box.height).toBeLessThanOrEqual((captionTop ?? layout.height) + 1);
}

for (const viewport of [
  { width: 844, height: 390 },
  { width: 667, height: 375 },
]) {
  test.describe(`iPhone ${viewport.width}x${viewport.height}`, () => {
    test.use({
      viewport,
      screen: viewport,
      deviceScaleFactor: 2,
      hasTouch: true,
      isMobile: true,
    });

    test(`one-button play works by tap and Space with captions and largest text`, async ({ context, page }) => {
      await startPhone(
        context,
        page,
        { oneButtonPlay: true, oneButtonSpeed: 'fast', captions: true, textSize: 'larger', reducedMotion: 'on' },
        { 'pop-the-seed-pods': { difficulty: 4, recentRounds: [], daysPracticed: [] } },
      );

      // Home map shows a solid thick outline on the lit control above the caption strip.
      const lit = page.locator('[data-scan-current="true"]');
      await expect(lit).toHaveCount(1);
      expect(await lit.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid');
      const homeCaptionTop = (await page.locator('.wk-caption-line').boundingBox())?.y;
      await expectInsideViewport(lit, page, homeCaptionTop);

      await page.evaluate((path) => {
        location.hash = `#${path}`;
      }, ACTIVITY_PATH('pop-the-seed-pods'));
      await expect(page.locator('[data-activity="pop-the-seed-pods"]')).toBeVisible();
      await expect(page.locator('[data-scan-current="true"]')).toHaveAttribute('data-pod', /.+/, { timeout: 10_000 });
      const podsLeft = page.locator('[data-pods-left]');
      const before = Number(await podsLeft.getAttribute('data-pods-left'));
      expect(before).toBeGreaterThanOrEqual(2);

      // Tap empty area picks the lit pod.
      await page.touchscreen.tap(10, 200);
      await expect.poll(async () => Number(await podsLeft.getAttribute('data-pods-left'))).toBe(before - 1);

      // Wait for the next pod to light up, then press Space.
      await expect(page.locator('[data-scan-current="true"]')).toHaveAttribute('data-pod', /.+/, { timeout: 10_000 });
      await page.keyboard.press('Space');
      await expect.poll(async () => Number(await podsLeft.getAttribute('data-pods-left'))).toBe(before - 2);

      // Return to home map and confirm scanning resumes cleanly.
      await page.evaluate((path) => {
        location.hash = `#${path}`;
      }, HOME_PATH);
      await expect(lit).toHaveCount(1);
    });

    test(`finish screen fits with captions and largest text`, async ({ context, page }) => {
      if (countTheFlowers.kind !== 'rounds') throw new Error('count-the-flowers is a rounds activity');
      const flowers = countTheFlowers;
      const range = flowers.difficulty['band-3-5'];
      if (range === undefined) throw new Error('Missing band-3-5 difficulty for count-the-flowers');
      await startPhone(context, page, { captions: true, textSize: 'larger' });
      await page.evaluate((path) => {
        location.hash = `#${path}`;
      }, ACTIVITY_PATH(flowers.id));

      const asked: string[] = [];
      const history: RoundOutcome[] = [];
      let difficulty = range.min;
      for (let round = 0; round < flowers.roundsPerSession; round += 1) {
        const drawn = drawRound({
          sessionSeed: SEED,
          round,
          asked,
          generate: (levelSeed) =>
            flowers.generateLevel(levelSeed, difficulty, asContentBand('band-3-5'), asLookBand('band-3-5')),
          keyOf: (level) => questionOf(flowers, level),
        });
        asked.push(drawn.key);
        await expect(page.locator('[data-flower]')).toHaveCount(drawn.level.count);
        await page.locator(`[data-choice="${String(drawn.level.count)}"]`).click();
        history.push({ mistakes: 0, hintsUsed: 0, at: round, level: difficulty });
        difficulty = nextDifficulty(difficulty, history, range, 'band-3-5');
        if (round < flowers.roundsPerSession - 1) {
          await expect(page.locator('[data-choice]')).toHaveCount(drawn.level.choices.length);
        }
      }
      await expect(page.locator('.wk-finish')).toBeVisible({ timeout: 10_000 });
      const captionTop = (await page.locator('.wk-caption-line').boundingBox())?.y;
      await expectInsideViewport(page.locator('[data-control="replay"]'), page, captionTop);
      await expectInsideViewport(page.locator('[data-control="mute"]'), page, captionTop);
      await expectInsideViewport(page.locator('.wk-finish-game-icon'), page, captionTop);
      await expectInsideViewport(page.getByText(feedback.allDone.text, { exact: true }), page, captionTop);
      await expect(page.locator('.wk-caption-line')).toContainText(earlyFinish['count-the-flowers'].text);
      for (const button of await page.locator('.wk-calm-panel-actions button').all()) {
        await expectInsideViewport(button, page, captionTop);
      }
    });
  });
}

function findDoubleTreeSeed(): number {
  for (let seed = 1; seed < 500; seed += 1) {
    if (generateIsItReal(roundSeed(seed, 0), 3, 'band-6-8').cards[0] === 'double-tree') return seed;
  }
  throw new Error('Could not find a seed whose first Is it real? card is double-tree');
}

for (const viewport of [
  { width: 667, height: 375 },
  { width: 1024, height: 640 },
]) {
  test.describe(`Is it real? one-button scroll reveal at ${viewport.width}x${viewport.height}`, () => {
    test.use({
      viewport,
      screen: viewport,
      deviceScaleFactor: 2,
      hasTouch: viewport.width < 700,
      isMobile: viewport.width < 700,
    });

    test('scrolls Not sure yet fully into view inside its scroll container at largest text', async ({
      context,
      page,
    }) => {
      const seed = findDoubleTreeSeed();
      const profile = { id: 'e2e-child', avatarId: 'fox', colorId: 'sky', band: 'band-6-8' } as const;
      const saved = databaseWith({
        ...savedProfiles([profile], profile.id, {
          oneButtonPlay: true,
          oneButtonSpeed: 'fast',
          captions: true,
          textSize: 'larger',
          reducedMotion: 'on',
        }),
        [documentNames.progress(profile.id)]: JSON.stringify({
          version: 2,
          activities: { 'is-it-real': { difficulty: 3, recentRounds: [], daysPracticed: [] } },
        }),
      });
      await openTouchApp(context, page, saved, `?${testQuery({ seed })}`);
      await expect(page.locator('.wk-home')).toBeVisible();

      await page.evaluate((path) => {
        location.hash = `#${path}`;
      }, ACTIVITY_PATH('is-it-real'));
      await expect(page.locator('[data-card="double-tree"]')).toBeVisible();

      // Open all three double-tree clues via real clicks so the panel grows past the fold.
      for (const clue of ['sender', 'elsewhere', 'grownup']) {
        await page.locator(`[data-clue="${clue}"]`).evaluate((el) => {
          if (el instanceof HTMLButtonElement) el.click();
        });
        await expect(page.locator(`[data-clue-text="${clue}"]`)).toBeVisible();
      }

      // Wait for the fast scanner to reach "Not sure yet".
      const notSure = page.locator('[data-verdict="not-sure"]');
      await expect(notSure).toHaveAttribute('data-scan-current', 'true', { timeout: 25_000 });

      const bounds = await notSure.evaluate((el) => {
        const scroller = el.closest('.sl-stage');
        if (scroller === null) throw new Error('Missing .sl-stage scroll container');
        const targetRect = el.getBoundingClientRect();
        const scrollerRect = scroller.getBoundingClientRect();
        return {
          targetTop: targetRect.top,
          targetBottom: targetRect.bottom,
          scrollerTop: scrollerRect.top,
          scrollerBottom: scrollerRect.bottom,
          scrollTop: scroller.scrollTop,
          scrollHeight: scroller.scrollHeight,
          clientHeight: scroller.clientHeight,
          viewportHeight: window.innerHeight,
        };
      });
      expect(bounds.targetTop).toBeGreaterThanOrEqual(bounds.scrollerTop - 1);
      expect(bounds.targetBottom).toBeLessThanOrEqual(bounds.scrollerBottom + 1);
      expect(bounds.targetBottom).toBeLessThanOrEqual(bounds.viewportHeight + 1);
    });
  });
}

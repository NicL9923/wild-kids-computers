import { expect, test } from '@playwright/test';
import { ACTIVITY_PATH } from '../../src/activityShell/paths.ts';
import { strings as cornerStrings } from '../../src/app/parent-corner/strings.ts';
import { nextDifficulty } from '../../src/core/activityKit/difficulty.ts';
import { drawRound, questionOf } from '../../src/core/activityKit/roundDraw.ts';
import { asContentBand, asLookBand } from '../../src/core/bands.ts';
import type { RoundOutcome } from '../../src/core/storage/schemas.ts';
import { strings as controls } from '../../src/core/strings/shared/controls.ts';
import { strings as feedback } from '../../src/core/strings/shared/feedback.ts';
import countTheFlowers from '../../src/features/early-learning/activities/count-the-flowers/activity.ts';
import { strings as earlyFinish } from '../../src/features/early-learning/finish/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { openActivity, spokenIds } from '../support/activity.ts';
import { expectNudges } from '../support/audioLog.ts';
import { launchApp, type LaunchedApp } from '../support/launchApp.ts';
import { openCornerTab, openParentCorner, waitForHome } from './shellSupport.ts';

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

test('one-button play turns on in the parent corner, lists supported games, scans home and pods with Space/click/tap, and skips typing', async () => {
  launched = await launchApp({ band: 'band-3-5', seed: 4242, difficulty: 4 });
  const { page } = launched;
  await waitForHome(page);

  // Default is off: nothing lights up automatically.
  await expect(page.locator('[data-scan-current="true"]')).toHaveCount(0);

  await openParentCorner(page);
  await openCornerTab(page, 'settings');
  await page.getByRole('switch', { name: cornerStrings.oneButtonPlay.text }).click();
  await page
    .getByRole('group', { name: cornerStrings.oneButtonSpeed.text })
    .getByText(cornerStrings['one-button-speed-fast'].text)
    .click();

  // The covered games list is computed from the definitions.
  await page.locator('details[data-one-button-games] > summary').click();
  const list = page.locator('details[data-one-button-games]');
  await expect(list).toContainText('Count the flowers');
  await expect(list).toContainText('Pop the seed pods');
  await expect(list).not.toContainText('Typing course');
  await expect(list).not.toContainText('Press and hold');

  await page.getByRole('button', { name: controls.backToMeadow.text }).click();
  await waitForHome(page);

  // Home map lights up a real button with a thick outline (exit / guide / replay / mute / places).
  const lit = page.locator('[data-scan-current="true"]');
  await expect(lit).toHaveCount(1);
  const outlineStyle = await lit.evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(outlineStyle).toBe('solid');
  await expectAccessible(page);

  // Open pop-the-seed-pods: Space and clicking anywhere pick the lit choice without false nudges.
  await page.evaluate((path) => {
    location.hash = `#${path}`;
  }, ACTIVITY_PATH('pop-the-seed-pods'));
  await expect(page.locator('[data-activity="pop-the-seed-pods"]')).toBeVisible();
  // First lit button is exit, next is replay, next is mute, then the pods.
  await expect(page.locator('[data-control="exit"]')).toHaveAttribute('data-scan-current', 'true');
  // Advance past exit, replay, and mute onto the first seed pod.
  const podsLeft = page.locator('[data-pods-left]');
  const before = Number(await podsLeft.getAttribute('data-pods-left'));
  await expect(page.locator('[data-scan-current="true"]')).toHaveAttribute('data-pod', /.+/, { timeout: 10_000 });

  // Press real Space key to pop the lit pod.
  await page.keyboard.press('Space');
  await expect.poll(async () => Number(await podsLeft.getAttribute('data-pods-left'))).toBe(before - 1);

  // Wait for the next pod to light up, then click empty board area — picks the pod and counts zero nudges.
  await expect(page.locator('[data-scan-current="true"]')).toHaveAttribute('data-pod', /.+/, { timeout: 10_000 });
  await page.mouse.click(12, 500);
  await expect.poll(async () => Number(await podsLeft.getAttribute('data-pods-left'))).toBe(before - 2);
  await expectNudges(page, 0);

  // Keyboard-only activity in this child's band must never be scanned.
  await page.evaluate((path) => {
    location.hash = `#${path}`;
  }, ACTIVITY_PATH('any-key-party'));
  await expect(page.locator('[data-activity="any-key-party"]')).toBeVisible();
  await expect(page.locator('[data-scan-current="true"]')).toHaveCount(0);
});

test('the finish screen shows the game picture and speaks what the child just did', async () => {
  if (countTheFlowers.kind !== 'rounds') throw new Error('count-the-flowers is a rounds activity');
  const flowers = countTheFlowers;
  const seed = 4242;
  const app = await openActivity({
    activity: flowers.id,
    band: 'band-3-5',
    seed,
    difficulty: 1,
  });
  launched = app;
  const { page } = app;
  const range = flowers.difficulty['band-3-5'];
  if (range === undefined) throw new Error('Missing band-3-5 difficulty for count-the-flowers');
  const asked: string[] = [];
  const history: RoundOutcome[] = [];
  let difficulty = range.min;
  for (let round = 0; round < flowers.roundsPerSession; round += 1) {
    const drawn = drawRound({
      sessionSeed: seed,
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
  await expect(page.locator('.wk-finish-game-icon')).toBeVisible();
  await expect(page.getByText(feedback.allDone.text)).toBeVisible();
  await expect(page.getByText(earlyFinish['count-the-flowers'].text)).toBeVisible();
  await expect
    .poll(() => spokenIds(page))
    .toEqual(expect.arrayContaining([feedback.allDone.id, earlyFinish['count-the-flowers'].id]));
  await expectAccessible(page);
});

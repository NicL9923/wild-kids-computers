import { expect, test } from '@playwright/test';
import { strings as shellStrings } from '../../src/activityShell/strings.ts';
import { strings as cornerStrings } from '../../src/app/parent-corner/strings.ts';
import { strings as homeStrings } from '../../src/app/home/strings.ts';
import { documentNames } from '../../src/core/platform/names.ts';
import { progressDocument, settingsDocument } from '../../src/core/storage/schemas.ts';
import countTheFlowers from '../../src/features/early-learning/activities/count-the-flowers/activity.ts';
import { strings as earlyTogether } from '../../src/features/early-learning/together/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { goToActivity, spokenIds } from '../support/activity.ts';
import { FIXTURE_PROFILE, launchApp, type LaunchedApp } from '../support/launchApp.ts';
import { resizeWindow, saveScreen, settle } from '../support/screens.ts';
import { openCornerTab, openParentCorner, waitForHome } from './shellSupport.ts';

const SEED = 9_101;
const DAY_1 = Date.UTC(2026, 10, 10, 15, 0);
const DAY_2 = Date.UTC(2026, 10, 11, 15, 0);

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

test('overview plain sentences, reach, first shelf, and visibility controls with keyboard, phone, and 200% text', async () => {
  const progress = {
    ...progressDocument.defaults(),
    activities: {
      'count-the-flowers': {
        difficulty: 3,
        daysPracticed: ['2026-11-10', '2026-11-11'],
        recentRounds: [
          { mistakes: 0, hintsUsed: 0, level: 3, lookBand: 'band-3-5' as const, at: DAY_1 },
          { mistakes: 0, hintsUsed: 0, level: 3, lookBand: 'band-3-5' as const, at: DAY_1 + 60_000 },
          { mistakes: 0, hintsUsed: 0, level: 3, lookBand: 'band-3-5' as const, at: DAY_2 },
        ],
      },
      'find-the-key': {
        difficulty: 1,
        daysPracticed: ['2026-11-10'],
        recentRounds: [
          { mistakes: 3, hintsUsed: 1, level: 1, lookBand: 'band-3-5' as const, at: DAY_1 },
          { mistakes: 4, hintsUsed: 0, level: 1, lookBand: 'band-3-5' as const, at: DAY_1 + 60_000 },
          { mistakes: 2, hintsUsed: 1, level: 1, lookBand: 'band-3-5' as const, at: DAY_1 + 120_000 },
        ],
      },
    },
  };
  const settings = { ...settingsDocument.defaults(), firstShelf: true };

  launched = await launchApp(
    { band: 'band-3-5' },
    {
      documents: {
        [documentNames.progress(FIXTURE_PROFILE.id)]: JSON.stringify(progress),
        [documentNames.settings(FIXTURE_PROFILE.id)]: JSON.stringify(settings),
      },
    },
  );
  const { page } = launched;
  await resizeWindow(launched, { width: 1280, height: 800 });
  await waitForHome(page);
  await openParentCorner(page);

  // Overview shows plain sentences without scores, percentages, or comparisons.
  const summaryRegion = page.getByRole('region', { name: cornerStrings.overviewSummary.text });
  await expect(summaryRegion).toContainText(cornerStrings.overviewWorkedOn.text);
  await expect(summaryRegion).toContainText('Count the flowers and Find the key.');
  await expect(summaryRegion).toContainText(cornerStrings.overviewCameEasily.text);
  await expect(summaryRegion).toContainText(cornerStrings.overviewStillHard.text);
  await expectAccessible(page);
  await settle(page);
  await saveScreen(page, 'band-9-12', 'c8-parent-overview');

  // Navigate to Child settings by keyboard from the tab list.
  const overviewTab = page.getByRole('tab', { name: cornerStrings['tab-overview'].text });
  await overviewTab.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  const settingsTab = page.getByRole('tab', { name: cornerStrings['tab-settings'].text });
  await expect(settingsTab).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(settingsTab).toHaveAttribute('aria-selected', 'true');

  // First shelf switch ("Show everything") is off while firstShelf is true.
  const showAll = page.getByRole('switch', { name: cornerStrings.firstShelfShowEverything.text });
  await expect(showAll).toHaveAttribute('aria-checked', 'false');

  // Reach: change Numbers to Start ahead with keyboard arrows.
  const numbersGroup = page.getByRole('group', { name: cornerStrings['reach-subject-numbers'].text });
  const growRadio = numbersGroup.getByRole('radio', { name: cornerStrings['reach-mode-grow'].text });
  await expect(growRadio).toBeChecked();
  await growRadio.focus();
  await page.keyboard.press('ArrowRight');
  await expect(numbersGroup.getByRole('radio', { name: cornerStrings['reach-mode-ahead'].text })).toBeChecked();

  // What this child sees: hide Letters group and verify its games show "Hidden by Letters."
  const elSummary = page.locator('details[data-games-area="early-learning"] > summary');
  await elSummary.click();
  const lettersGroup = page.locator('[data-vis-group="letters"]');
  await lettersGroup.getByRole('switch', { name: 'Letters' }).click();
  await lettersGroup.locator('details[data-games-group="letters"] > summary').click();
  await expect(lettersGroup).toContainText(`${cornerStrings.stateHiddenBy.text} Letters.`);

  // Search by name filters games immediately and Clear restores places.
  const searchBox = page.getByLabel(cornerStrings.visibilitySearch.text);
  await searchBox.fill('fireflies');
  await expect(page.getByRole('switch', { name: 'Catch the fireflies' })).toBeVisible();
  await expect(page.locator('[data-vis-place="paint-studio"]')).toHaveCount(0);
  await expectAccessible(page);
  await settle(page);
  await saveScreen(page, 'band-9-12', 'c8-parent-settings-search');
  await page.getByRole('button', { name: cornerStrings.visibilityClearSearch.text }).click();
  await expect(page.locator('[data-vis-place="paint-studio"]')).toBeVisible();

  // Hiding the last game in Robot painter offers to hide Robot painter instead.
  const robotSummary = page.locator('details[data-games-area="robot-painter"] > summary');
  await robotSummary.click();
  const robotSwitches = page.locator('details[data-games-area="robot-painter"] [role="switch"]');
  const switchCount = await robotSwitches.count();
  for (let i = 0; i < switchCount; i += 1) {
    const sw = robotSwitches.nth(i);
    if ((await sw.getAttribute('aria-checked')) === 'true') {
      await sw.click();
    }
  }
  const robotPlace = page.locator('[data-vis-place="robot-painter"]');
  await expect(robotPlace.getByRole('alert')).toContainText(cornerStrings.emptyPlacePrompt.text);
  await robotPlace
    .getByRole('button', { name: `${cornerStrings.hidePlaceAction.text} ${homeStrings['place-robot-painter'].text}` })
    .click();
  await expect(robotPlace.getByRole('switch', { name: homeStrings['place-robot-painter'].text })).toHaveAttribute(
    'aria-checked',
    'false',
  );

  // Check layout and accessibility at 200% text size.
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  await page.locator('[data-section="reach"]').scrollIntoViewIfNeeded();
  await expectAccessible(page);
  await settle(page);
  await saveScreen(page, 'band-9-12', 'c8-parent-settings-200pct');
  const overflow200 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow200).toBeLessThanOrEqual(4);

  // Reset root font size and check compact desktop 1024x640.
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '';
  });
  await resizeWindow(launched, { width: 1024, height: 640 });
  await openCornerTab(page, 'overview');
  await expectAccessible(page);
  await settle(page);
  await saveScreen(page, 'band-9-12', 'c8-parent-overview-compact');
  const overflowCompact = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflowCompact).toBeLessThanOrEqual(4);
});

test('finish screen speaks and quietly shows the try-together line for ages 3 to 5 without blocking leaving', async () => {
  launched = await launchApp({ band: 'band-3-5', seed: SEED, activity: 'count-the-flowers' });
  const { page } = launched;
  await resizeWindow(launched, { width: 1024, height: 640 });
  await goToActivity(page, 'count-the-flowers');

  // Complete one session of count-the-flowers to reach the FinishScreen.
  const totalRounds = countTheFlowers.kind === 'rounds' ? countTheFlowers.roundsPerSession : 5;
  for (let round = 0; round < totalRounds; round += 1) {
    await expect(page.locator('.wk-activity-stage[data-resting="false"]')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('[data-flower]').first()).toBeVisible({ timeout: 10_000 });
    const flowerCount = await page.locator('[data-flower]').count();
    await page.locator(`[data-choice="${String(flowerCount)}"]`).click();
    await expect(page.locator(`[data-choice="${String(flowerCount)}"]`)).toHaveAttribute('data-answer', 'true');
    if (round < totalRounds - 1) {
      await expect(page.locator('.wk-activity-stage[data-resting="true"]')).toBeVisible({ timeout: 5_000 });
    }
  }

  const finish = page.locator('[data-screen="finish"]');
  await expect(finish).toBeVisible({ timeout: 15_000 });
  const together = page.locator('[data-finish-together="true"]');
  await expect(together).toBeVisible();
  await expect(together).toContainText(shellStrings.tryWithGrownUp.text);
  await expect(together).toContainText(earlyTogether['count-the-flowers'].text);
  await expect.poll(() => spokenIds(page)).toContain(shellStrings.tryWithGrownUp.id);
  await expect.poll(() => spokenIds(page)).toContain(earlyTogether['count-the-flowers'].id);

  await expectAccessible(page);
  await settle(page);
  await saveScreen(page, 'band-3-5', 'c8-finish-try-together');

  // Leaving works immediately.
  await page.getByRole('button', { name: shellStrings.goBack.text }).click();
  await expect(page.locator('.wk-area-screen[data-area="early-learning"]')).toBeVisible();
});

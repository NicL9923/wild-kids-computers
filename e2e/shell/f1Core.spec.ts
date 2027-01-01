import { expect, test } from '@playwright/test';
import { ACTIVITY_PATH, AREA_PATH } from '../../src/activityShell/paths.ts';
import { strings as shellStrings } from '../../src/activityShell/strings.ts';
import { HOME_PATH } from '../../src/app/paths.ts';
import { strings as homeStrings } from '../../src/app/home/strings.ts';
import { MODULE_PLACES } from '../../src/core/activityKit/moduleIds.ts';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { documentNames } from '../../src/core/platform/names.ts';
import { progressDocument, settingsDocument } from '../../src/core/storage/schemas.ts';
import { generateLevel as generateAddLevel } from '../../src/features/early-learning/activities/add-and-subtract/level.ts';
import { PAINT_STUDIO_PATH } from '../../src/features/paint-studio/paths.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { goToActivity, resizeWindow, speechSettled, spokenIds } from '../support/activity.ts';
import { FIXTURE_PROFILE, launchApp, type LaunchedApp } from '../support/launchApp.ts';
import { ON_PAGE } from '../support/pages.ts';
import { saveScreen, settle } from '../support/screens.ts';

const SEED = 4_242;
const DAY_1 = Date.UTC(2026, 10, 10, 15, 0);
const DAY_2 = Date.UTC(2026, 10, 11, 15, 0);
const DEFAULT_SIZE = { width: 1280, height: 800 } as const;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

function secureRounds(level: number) {
  return {
    difficulty: level,
    daysPracticed: ['2026-11-10', '2026-11-11'],
    hadCleanRound: true,
    recentRounds: [
      { mistakes: 0, hintsUsed: 0, level, lookBand: 'band-3-5' as const, at: DAY_1 },
      { mistakes: 0, hintsUsed: 0, level, lookBand: 'band-3-5' as const, at: DAY_1 + 60_000 },
      { mistakes: 0, hintsUsed: 0, level, lookBand: 'band-3-5' as const, at: DAY_1 + 120_000 },
      { mistakes: 0, hintsUsed: 0, level, lookBand: 'band-3-5' as const, at: DAY_2 },
      { mistakes: 0, hintsUsed: 0, level, lookBand: 'band-3-5' as const, at: DAY_2 + 60_000 },
    ],
  };
}

test('a child grows past a band ceiling in place without the visit restarting', async () => {
  const fourYesterday = Array.from({ length: 4 }, (_, index) => ({
    mistakes: 0,
    hintsUsed: 0,
    level: 4,
    lookBand: 'band-3-5' as const,
    at: DAY_1 + index * 60_000,
  }));
  const progress = {
    ...progressDocument.defaults(),
    activities: {
      'add-and-subtract': {
        difficulty: 4,
        hadCleanRound: true,
        daysPracticed: ['2026-11-10'],
        recentRounds: fourYesterday,
      },
    },
  };

  launched = await launchApp(
    { band: 'band-3-5', seed: SEED, activity: 'add-and-subtract' },
    { documents: { [documentNames.progress(FIXTURE_PROFILE.id)]: JSON.stringify(progress) } },
  );
  const { page } = launched;
  await resizeWindow(launched, DEFAULT_SIZE);
  await goToActivity(page, 'add-and-subtract');

  // Stamp the activity screen root so a remount of ActivityRun would erase it.
  await page.locator('[data-activity="add-and-subtract"]').evaluate((element) => {
    element.setAttribute('data-visit-marker', 'same-visit');
  });

  // Round 0 plays at level 4 (top of band-3-5).
  const round0 = generateAddLevel(roundSeed(SEED, 0), 4, 'band-3-5');
  await page.locator(`[data-choice="${String(round0.answer)}"]`).click();
  await expect(page.locator(`[data-choice="${String(round0.answer)}"]`)).toHaveAttribute('data-answer', 'true');

  // Round 1 must advance in place to level 5 (band-6-8 content) with lookBand still band-3-5.
  const round1 = generateAddLevel(roundSeed(SEED, 1), 5, 'band-6-8');
  await expect(page.locator(`[data-choice="${String(round1.answer)}"]`)).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('[data-activity="add-and-subtract"]')).toHaveAttribute('data-visit-marker', 'same-visit');
  await expect(page.locator('html')).toHaveAttribute('data-band', 'band-3-5');
  await expect(page.locator('html')).toHaveAttribute('data-age-band', 'band-3-5');

  // Saved progress records difficulty 5 and the level proved.
  await expect
    .poll(async () => {
      const text = await page.evaluate(async (name) => {
        const testHook: unknown = Reflect.get(window, 'wkcTest');
        if (typeof testHook !== 'object' || testHook === null) return null;
        const bridge: unknown = Reflect.get(testHook, 'bridge');
        if (typeof bridge !== 'object' || bridge === null) return null;
        const documents: unknown = Reflect.get(bridge, 'documents');
        if (typeof documents !== 'object' || documents === null) return null;
        const read: unknown = Reflect.get(documents, 'read');
        if (typeof read !== 'function') return null;
        const value: unknown = await Reflect.apply(read, documents, [name]);
        return typeof value === 'string' ? value : null;
      }, documentNames.progress(FIXTURE_PROFILE.id));
      if (text === null) return null;
      const parsed = progressDocument.schema.parse(JSON.parse(text));
      return {
        difficulty: parsed.activities['add-and-subtract']?.difficulty,
        secured: parsed.activities['add-and-subtract']?.secured,
      };
    })
    .toEqual({ difficulty: 5, secured: { lookBand: 'band-3-5', level: 4 } });

  await settle(page);
  await saveScreen(page, 'band-3-5', 'f1-grown-in-place');
  await expectAccessible(page);
});

test('a hidden game and a hidden place stay hidden everywhere, and zero places asks for a grown-up', async () => {
  const settings = {
    ...settingsDocument.defaults(),
    hiddenActivities: ['count-the-flowers'],
    hiddenModules: { places: ['paint-studio'], groups: [], topics: [] },
  };
  const progress = {
    ...progressDocument.defaults(),
    activities: {
      'count-the-flowers': {
        difficulty: 2,
        daysPracticed: ['2026-11-11'],
        recentRounds: [{ mistakes: 0, hintsUsed: 0, level: 2, lookBand: 'band-3-5' as const, at: DAY_2 }],
      },
      'color-match': {
        difficulty: 2,
        daysPracticed: ['2026-11-10'],
        recentRounds: [{ mistakes: 0, hintsUsed: 0, level: 2, lookBand: 'band-3-5' as const, at: DAY_1 }],
      },
    },
  };

  launched = await launchApp(
    { band: 'band-3-5' },
    {
      documents: {
        [documentNames.settings(FIXTURE_PROFILE.id)]: JSON.stringify(settings),
        [documentNames.progress(FIXTURE_PROFILE.id)]: JSON.stringify(progress),
      },
    },
  );
  const { page } = launched;
  await resizeWindow(launched, DEFAULT_SIZE);

  // Hidden place is off the map and blocked by direct address.
  await expect(page.locator('[data-place="early-learning"]')).toBeVisible();
  await expect(page.locator('[data-place="paint-studio"]')).toHaveCount(0);
  await page.evaluate((hash) => {
    window.location.hash = hash;
  }, `#${PAINT_STUDIO_PATH}`);
  await expect.poll(() => page.evaluate(() => window.location.hash)).toBe(`#${HOME_PATH}`);

  // Hidden game is absent from its area and from "Played lately", and blocked by direct address.
  await page.locator('[data-place="early-learning"]').click();
  await expect(page.locator('.wk-area-screen[data-area="early-learning"]')).toBeVisible();
  await expect(page.locator('[data-recent-tile="count-the-flowers"]')).toHaveCount(0);
  await page.locator('[data-group-tab="numbers"]').click();
  await expect(page.locator('[data-activity-tile="count-the-flowers"]')).toHaveCount(0);
  await page.evaluate(
    (hash) => {
      window.location.hash = hash;
    },
    `#${ACTIVITY_PATH('count-the-flowers')}`,
  );
  await expect.poll(() => page.evaluate(() => window.location.hash)).toBe(`#${AREA_PATH('early-learning')}`);

  await launched.close();
  launched = undefined;

  // Zero eligible places shows the calm spoken line asking for a grown-up.
  const allHiddenSettings = {
    ...settingsDocument.defaults(),
    hiddenModules: { places: [...MODULE_PLACES], groups: [], topics: [] },
  };
  launched = await launchApp(
    { band: 'band-3-5' },
    { documents: { [documentNames.settings(FIXTURE_PROFILE.id)]: JSON.stringify(allHiddenSettings) } },
  );
  const emptyPage = launched.page;
  await resizeWindow(launched, DEFAULT_SIZE);
  await expect(emptyPage.locator('.wk-home-empty-text')).toHaveText(homeStrings.askGrownUp.text);
  await expect(emptyPage.locator('[data-place]')).toHaveCount(0);
  await expect.poll(() => spokenIds(emptyPage)).toContain(homeStrings.askGrownUp.id);
  await settle(emptyPage);
  await saveScreen(emptyPage, 'band-3-5', 'f1-zero-places');
  await expectAccessible(emptyPage);
});

test('an age-restricted area stays locked by direct address for younger bands', async () => {
  for (const band of ['band-3-5', 'band-9-12'] as const) {
    launched = await launchApp({ band });
    const { page } = launched;
    await resizeWindow(launched, DEFAULT_SIZE);
    await expect(page.locator('[data-place="early-learning"]')).toBeVisible();
    await expect(page.locator('[data-place="life-prep"]')).toHaveCount(0);
    await page.evaluate(
      (hash) => {
        window.location.hash = hash;
      },
      `#${AREA_PATH('life-prep')}`,
    );
    await expect.poll(() => page.evaluate(() => window.location.hash)).toBe(`#${HOME_PATH}`);
    await launched.close();
    launched = undefined;
  }
});

test('something new offers one ready game, works by click and keyboard, and saves to foundActivities', async () => {
  const readyProgress = {
    ...progressDocument.defaults(),
    activities: {
      'letter-sounds': secureRounds(5),
      'build-the-word': secureRounds(4),
    },
  };

  // Part 1: open by click, verify it persists in foundActivities on return.
  launched = await launchApp(
    { band: 'band-3-5' },
    { documents: { [documentNames.progress(FIXTURE_PROFILE.id)]: JSON.stringify(readyProgress) } },
  );
  let { page } = launched;
  await resizeWindow(launched, DEFAULT_SIZE);
  await page.locator('[data-place="early-learning"]').click();
  await expect(page.locator('.wk-area-screen[data-area="early-learning"]')).toBeVisible();
  const offer = page.locator('[data-something-new="sight-words"]');
  // Navigate pages if the quiet tile sits on the second page of Letters.
  const nextPage = page.locator('[data-pages="next"]');
  while (!(await offer.isVisible()) && (await nextPage.isVisible())) {
    if ((await nextPage.getAttribute('aria-disabled')) === 'true') break;
    await nextPage.click();
  }
  await expect(offer).toBeVisible();
  await settle(page);
  await saveScreen(page, 'band-3-5', 'f1-something-new');
  await expectAccessible(page);

  await offer.click();
  await expect(page.locator('[data-activity="sight-words"]')).toBeVisible();

  // Returning to the area screen shows sight-words as a normal tile (saved in foundActivities).
  await page.locator('[data-control="exit"]').click();
  await expect(page.locator('.wk-area-screen[data-area="early-learning"]')).toBeVisible();
  await expect(page.locator('[data-activity-tile="sight-words"]')).toHaveCount(1);
  await expect(page.locator('[data-something-new="sight-words"]')).toHaveCount(0);

  await launched.close();
  launched = undefined;

  // Part 2: open by keyboard (Tab to the tile, hear offer spoken on focus, press Enter).
  launched = await launchApp(
    { band: 'band-3-5' },
    { documents: { [documentNames.progress(FIXTURE_PROFILE.id)]: JSON.stringify(readyProgress) } },
  );
  ({ page } = launched);
  await resizeWindow(launched, DEFAULT_SIZE);
  await page.locator('[data-place="early-learning"]').click();
  await expect(page.locator('.wk-area-screen[data-area="early-learning"]')).toBeVisible();
  const kbOffer = page.locator('[data-something-new="sight-words"]');
  const kbNext = page.locator('[data-pages="next"]');
  while (!(await kbOffer.isVisible()) && (await kbNext.isVisible())) {
    if ((await kbNext.getAttribute('aria-disabled')) === 'true') break;
    await kbNext.click();
  }
  await expect(kbOffer).toBeVisible();
  await speechSettled(page);
  for (let tries = 0; tries < 40; tries += 1) {
    const focused = await kbOffer.evaluate((element) => document.activeElement === element);
    if (focused) break;
    await page.keyboard.press('Tab');
  }
  await expect(kbOffer).toBeFocused();
  await expect.poll(() => spokenIds(page)).toContain(shellStrings.somethingNewOffer.id);
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-activity="sight-words"]')).toBeVisible();
});

test('firstShelf shows starter games for band-3-5 and reveals the rest via See all', async () => {
  const settings = { ...settingsDocument.defaults(), firstShelf: true };
  launched = await launchApp(
    { band: 'band-3-5' },
    { documents: { [documentNames.settings(FIXTURE_PROFILE.id)]: JSON.stringify(settings) } },
  );
  const { page } = launched;
  await resizeWindow(launched, DEFAULT_SIZE);
  await page.locator('[data-place="early-learning"]').click();
  await expect(page.locator(`.wk-area-screen[data-area="early-learning"] ${ON_PAGE}`).first()).toBeVisible();

  const seeAll = page.locator('[data-see-all="true"]');
  await expect(seeAll).toBeVisible();
  const beforeCount = await page.locator('[data-activity-tile]').count();
  await settle(page);
  await saveScreen(page, 'band-3-5', 'f1-first-shelf');
  await expectAccessible(page);

  await seeAll.click();
  await expect(seeAll).toHaveCount(0);
  // After clicking See all, early-learning shows all its tabs and games.
  const tabCount = await page.locator('[data-group-tab]').count();
  expect(tabCount).toBeGreaterThanOrEqual(4);
  expect(beforeCount).toBeLessThanOrEqual(10);
});

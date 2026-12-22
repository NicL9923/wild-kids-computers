/** The toy desktop on a tablet and on a small screen with large text, in the browser build. */
import { expect, test, type Page } from '@playwright/test';
import { ACTIVITY_PATH } from '../../src/activityShell/paths.ts';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import type { Band } from '../../src/core/bands.ts';
import { documentNames, type DocumentName } from '../../src/core/platform/names.ts';
import { appDocument, settingsDocument } from '../../src/core/storage/schemas.ts';
import { generateLevel as generateControls } from '../../src/features/toy-desktop/lessons/controls/level.ts';
import { generateLevel } from '../../src/features/toy-desktop/lessons/move-and-resize/level.ts';

const PROFILE = 'e2e-child';

interface Start {
  readonly activity: string;
  readonly band: Band;
  readonly seed: number;
  readonly difficulty: number;
  readonly largeText?: boolean;
}

/** Opens a lesson for a ready profile, with the round's seed and difficulty fixed. */
async function openLesson(page: Page, { activity, band, seed, difficulty, largeText = false }: Start): Promise<void> {
  // The session seed is the one place the app draws a single 32 bit number.
  await page.addInitScript((value) => {
    const random = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = (array) => {
      if (array instanceof Uint32Array && array.length === 1) {
        array[0] = value;
        return array;
      }
      return random(array);
    };
  }, seed);
  await page.goto('/?wkc-test=1');
  await page.waitForFunction(() => window.wkcTest !== undefined);
  const text = largeText ? { textSize: 'larger', letterSpacing: 'wider' } : {};
  const progress = { [activity]: { difficulty, recentRounds: [], daysPracticed: [] } };
  const documents: [DocumentName, unknown][] = [
    [documentNames.app, { ...appDocument.defaults(), firstLaunchDone: true, lastActiveProfileId: PROFILE }],
    [documentNames.profiles, { version: 1, profiles: [{ id: PROFILE, avatarId: 'fox', colorId: 'sky', band }] }],
    [documentNames.settings(PROFILE), { ...settingsDocument.defaults(), ...text }],
    [documentNames.progress(PROFILE), { version: 1, activities: progress }],
  ];
  for (const [name, document] of documents) {
    await page.evaluate(
      async ([documentName, body]) => {
        await window.wkcTest?.bridge.documents.write(documentName, body);
      },
      [name, JSON.stringify(document)] as const,
    );
  }
  await page.reload();
  await page.locator('.wk-home').waitFor();
  await page.evaluate(
    (hash) => {
      window.location.hash = hash;
    },
    `#${ACTIVITY_PATH(activity)}`,
  );
  await page.locator('.td-desktop[data-measured="true"]').waitFor();
}

const box = async (page: Page, selector: string) => {
  const found = await page.locator(selector).boundingBox();
  if (found === null) throw new Error(`${selector} is not on screen`);
  return found;
};

test.describe('with a finger on a tablet', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 1180, height: 820 } });

  // The hardest difficulty of a seed whose box is narrower than the window: the smallest it gets.
  test('the picture window shrinks to fit the smallest box the lesson asks for', async ({ page }) => {
    const band = 'band-6-8';
    const difficulty = 8;
    let seed = 1;
    const narrows = () => {
      const made = generateLevel(roundSeed(seed, 0), difficulty, band);
      return made.outline.width < made.place.width && made.outline.height < made.place.height;
    };
    while (!narrows()) seed += 1;
    const level = generateLevel(roundSeed(seed, 0), difficulty, band);
    await openLesson(page, { activity: 'move-and-resize', band, seed, difficulty });
    const scale = (await box(page, '.td-desktop')).width / level.desktop.size.width;

    const carry = async (selector: string, by: { x: number; y: number }) => {
      const from = await box(page, selector);
      const grab = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
      await page.touchscreen.tap(grab.x, grab.y);
      await page.touchscreen.tap(grab.x + by.x * scale, grab.y + by.y * scale);
    };
    await carry('.td-title', { x: level.place.x - level.start.x, y: level.place.y - level.start.y });
    await expect(page.locator('[data-mark="outline"]')).toBeVisible();
    await carry('.td-resize', {
      x: level.outline.width - level.place.width,
      y: level.outline.height - level.place.height,
    });

    await expect(page.locator('.wk-feedback-mark[data-kind="correct"]').last()).toBeVisible();
    const window = await box(page, '[data-window]');
    expect(Math.abs(window.width / scale - level.outline.width)).toBeLessThanOrEqual(level.tolerance);
    expect(Math.abs(window.height / scale - level.outline.height)).toBeLessThanOrEqual(level.tolerance);
  });
});

// The system keyboard of an iPad in landscape leaves the app about half its height.
const KEYBOARD_UP = { width: 1180, height: 420 };

/** Taps the box, then shrinks the app as the keyboard does, and expects the box still showing. */
async function staysShowing(page: Page, selector: string): Promise<void> {
  const field = page.locator(selector);
  await field.tap();
  await page.setViewportSize(KEYBOARD_UP);
  // The desktop measures its new space and lays its windows out again.
  await expect.poll(async () => (await box(page, '.td-desktop')).height).toBeLessThan(KEYBOARD_UP.height);
  await expect
    .poll(() =>
      field.evaluate((element) => {
        const found = element.getBoundingClientRect();
        // The whole height of the box, not only an edge of it.
        return [found.top + 4, found.bottom - 4].every((y) =>
          element.contains(document.elementFromPoint(found.x + 20, y)),
        );
      }),
    )
    .toBe(true);
}

test.describe('typing on a tablet, with the system keyboard up', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 1180, height: 820 } });

  test('the name of a note being saved', async ({ page }) => {
    await openLesson(page, { activity: 'save-and-open', band: 'band-6-8', seed: 11, difficulty: 1 });
    await page.locator('[data-menu="file"]').tap();
    await page.locator('[data-command="save"]').tap();
    await staysShowing(page, '[data-dialog-window] input');
  });

  test('the computer name in the settings', async ({ page }) => {
    const band = 'band-9-12';
    let seed = 1;
    while (generateControls(roundSeed(seed, 0), 6, band).targets[0]?.kind !== 'text') seed += 1;
    await openLesson(page, { activity: 'controls', band, seed, difficulty: 6 });
    await staysShowing(page, '[data-text-field="computer-name"]');
  });
});

test.describe('with the largest text on a small screen', () => {
  test.use({ viewport: { width: 1024, height: 640 } });

  for (const { activity, difficulty } of [
    { activity: 'copy-and-paste', difficulty: 1 },
    { activity: 'find-it', difficulty: 3 },
    { activity: 'switch-windows', difficulty: 3 },
    { activity: 'open-and-close', difficulty: 8 },
  ]) {
    const band = activity === 'find-it' ? 'band-9-12' : 'band-6-8';
    test(`no window of ${activity} cuts off what is in it`, async ({ page }) => {
      await openLesson(page, { activity, band, seed: 7, difficulty, largeText: true });
      // Open and close starts with its app closed.
      if (activity === 'open-and-close') await page.locator('[data-desktop-icon^="app:"]').first().click();
      await page.locator('[data-window]').first().waitFor();
      const cut = await page.locator('.td-window-body').evaluateAll((bodies) =>
        bodies.map((body) => ({
          x: Math.max(0, body.scrollWidth - body.clientWidth),
          y: Math.max(0, body.scrollHeight - body.clientHeight),
        })),
      );
      expect(cut).toEqual(cut.map(() => ({ x: 0, y: 0 })));
    });
  }
});

// The note sits above the music box. Neither may grow over the other's title bar, or the child
// cannot bring that window forward without changing what is in it.
for (const viewport of [
  { width: 1180, height: 820 },
  { width: 1280, height: 800 },
  { width: 1024, height: 640 },
]) {
  test(`both windows of undo-and-redo can be reached at ${String(viewport.width)} wide`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openLesson(page, { activity: 'undo-and-redo', band: 'band-6-8', seed: 7, difficulty: 3 });
    for (const app of ['notepad', 'music-box']) {
      const title = page.locator(`[data-window][data-app="${app}"] .td-title-bar`);
      const covered = await title.evaluate((bar) => {
        const found = bar.getBoundingClientRect();
        const top = document.elementFromPoint(found.x + found.width / 2, found.y + found.height / 2);
        return !bar.contains(top);
      });
      expect(covered, app).toBe(false);
    }
  });
}

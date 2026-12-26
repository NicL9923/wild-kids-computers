/** The toy desktop on a tablet and on a small screen with large text, in the browser build. */
import { expect, test, type Page } from '@playwright/test';
import { ACTIVITY_PATH } from '../../src/activityShell/paths.ts';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import type { Band } from '../../src/core/bands.ts';
import { documentNames, type DocumentName } from '../../src/core/platform/names.ts';
import { appDocument, progressDocument, settingsDocument } from '../../src/core/storage/schemas.ts';
import { generateLevel as generateControls } from '../../src/features/toy-desktop/lessons/controls/level.ts';
import { generateLevel } from '../../src/features/toy-desktop/lessons/move-and-resize/level.ts';
import { databaseWith, openTouchApp } from '../support/touchApp.ts';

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
    [documentNames.progress(PROFILE), { version: 2, activities: progress }],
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

const IPHONE_VIEWPORTS = [
  { width: 844, height: 390 },
  { width: 667, height: 375 },
] as const;

const PHONE_TOY_LESSONS: readonly { activity: string; band: Band; difficulty: number; openApp?: string }[] = [
  { activity: 'open-and-close', band: 'band-3-5', difficulty: 1, openApp: 'first' },
  { activity: 'open-and-close', band: 'band-6-8', difficulty: 3, openApp: 'first' },
  { activity: 'move-and-resize', band: 'band-6-8', difficulty: 3 },
  { activity: 'switch-windows', band: 'band-6-8', difficulty: 3 },
  { activity: 'menus', band: 'band-6-8', difficulty: 3 },
  { activity: 'files-and-folders', band: 'band-6-8', difficulty: 3 },
  { activity: 'trash', band: 'band-6-8', difficulty: 3 },
  { activity: 'save-and-open', band: 'band-6-8', difficulty: 3 },
  { activity: 'copy-and-paste', band: 'band-6-8', difficulty: 3 },
  { activity: 'undo-and-redo', band: 'band-6-8', difficulty: 3 },
  { activity: 'controls', band: 'band-6-8', difficulty: 3 },
  { activity: 'find-it', band: 'band-9-12', difficulty: 3 },
  { activity: 'fix-it', band: 'band-6-8', difficulty: 5 },
  { activity: 'one-click-or-two', band: 'band-6-8', difficulty: 3 },
  { activity: 'toy-computer-jobs', band: 'band-6-8', difficulty: 4, openApp: 'app:file-explorer' },
  { activity: 'the-toy-web', band: 'band-6-8', difficulty: 1 },
  { activity: 'the-toy-web', band: 'band-9-12', difficulty: 4 },
  { activity: 'the-toy-web', band: 'band-9-12', difficulty: 6 },
  { activity: 'toy-desktop-free-play', band: 'band-6-8', difficulty: 1, openApp: 'app:calculator' },
  { activity: 'toy-desktop-free-play', band: 'band-6-8', difficulty: 1, openApp: 'app:browser' },
];

for (const viewport of IPHONE_VIEWPORTS) {
  test.describe(`toy desktop on iPhone held sideways (${String(viewport.width)}x${String(viewport.height)})`, () => {
    test.use({ hasTouch: true, isMobile: true, viewport });

    for (const lesson of PHONE_TOY_LESSONS) {
      test(`${lesson.activity} (${lesson.band}${lesson.openApp ? `, ${lesson.openApp}` : ''}, d${String(lesson.difficulty)}) shows a usable window and reachable controls`, async ({
        context,
        page,
      }) => {
        const docs: Record<string, string> = {
          [documentNames.app]: JSON.stringify({
            ...appDocument.defaults(),
            firstLaunchDone: true,
            lastActiveProfileId: PROFILE,
          }),
          [documentNames.profiles]: JSON.stringify({
            version: 1,
            profiles: [{ id: PROFILE, avatarId: 'fox', colorId: 'sky', band: lesson.band }],
          }),
          [documentNames.settings(PROFILE)]: JSON.stringify(settingsDocument.defaults()),
          [documentNames.progress(PROFILE)]: JSON.stringify({
            ...progressDocument.defaults(),
            activities: { [lesson.activity]: { difficulty: lesson.difficulty, recentRounds: [], daysPracticed: [] } },
          }),
        };
        await openTouchApp(context, page, databaseWith(docs), '?wkc-test&wkc-seed=7');
        await page.locator('.wk-home').waitFor();
        await page.evaluate(
          (hash) => {
            window.location.hash = hash;
          },
          `#${ACTIVITY_PATH(lesson.activity)}`,
        );
        await page.locator('.td-desktop[data-measured="true"]').waitFor();
        if (lesson.openApp === 'first') {
          await page.locator('[data-desktop-icon]').first().click();
        } else if (lesson.openApp !== undefined) {
          await page.locator(`[data-desktop-icon="${lesson.openApp}"]`).click();
        }
        await page.locator('[data-window]').first().waitFor();

        const report = await page.evaluate(() => {
          const scale = window.visualViewport?.scale ?? 1;
          const menu = document.querySelector('.td-menu-bar')?.getBoundingClientRect() ?? null;
          const task = document.querySelector('.td-task-strip')?.getBoundingClientRect() ?? null;
          const barsAligned = menu === null || task === null || Math.abs(menu.top - task.top) <= 2;
          const windows = [...document.querySelectorAll('.td-window')].map((win) => {
            const body = win.querySelector('.td-window-body');
            const bodyRect = body?.getBoundingClientRect();
            return {
              app: win.getAttribute('data-app'),
              bodyPt: bodyRect === undefined ? 0 : bodyRect.height * scale,
              scrollX: body === null ? 0 : Math.max(0, body.scrollWidth - body.clientWidth),
              scrollY: body === null ? 0 : Math.max(0, body.scrollHeight - body.clientHeight),
            };
          });
          // Every visible button in the screen keeps at least a 44-point tap target on glass.
          // `.td-item-select` and `.td-item-grip` expand their hit boxes with ::before to a full target.
          const tooSmall = [...document.querySelectorAll('.td-screen button')]
            .filter((el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
            .flatMap((el) => {
              const rect = el.getBoundingClientRect();
              if (rect.width < 2 || rect.height < 2) return [];
              const extra =
                el.classList.contains('td-item-select') || el.classList.contains('td-item-grip') ? 1 / 0.75 : 1;
              const pts = Math.min(rect.width, rect.height) * extra * scale;
              return pts < 43.5 ? [`${el.className}: ${pts.toFixed(1)}pt`] : [];
            });
          return { device: document.documentElement.dataset.device, scale, barsAligned, windows, tooSmall };
        });

        expect(report.device).toBe('phone');
        expect(report.scale).toBeLessThan(1);
        expect(report.barsAligned, 'menu bar and task strip share one row').toBe(true);
        expect(report.tooSmall, 'controls stay at or above 44pt').toEqual([]);
        expect(report.windows.length).toBeGreaterThan(0);
        for (const win of report.windows) {
          expect(win.bodyPt, `${String(win.app)} work area height`).toBeGreaterThanOrEqual(44);
          expect(win.scrollX, `${String(win.app)} horizontal overflow`).toBe(0);
          expect(win.scrollY, `${String(win.app)} vertical overflow`).toBe(0);
        }

        if (lesson.activity === 'the-toy-web' || lesson.openApp === 'app:browser') {
          const web = await page.evaluate(() => {
            const bar = document.querySelector('.td-browser-bar');
            const barItems = bar
              ? [...bar.querySelectorAll('button, input')].filter((el) =>
                  el.checkVisibility({ visibilityProperty: true, opacityProperty: true }),
                )
              : [];
            const tops = barItems.map((el) => el.getBoundingClientRect().top);
            const barSingleRow = tops.length > 0 && Math.max(...tops) - Math.min(...tops) <= 6;
            const body = document.querySelector('.td-browser-body');
            const bodyRect = body?.getBoundingClientRect() ?? null;
            const visibleLinks = body
              ? [...body.querySelectorAll('.td-browser-link, .td-browser-result-button')].filter((el) => {
                  const rect = el.getBoundingClientRect();
                  return (
                    bodyRect !== null &&
                    rect.height > 0 &&
                    rect.bottom <= bodyRect.bottom + 2 &&
                    rect.top >= bodyRect.top - 2
                  );
                }).length
              : 0;
            const heading = body?.querySelector('.td-browser-heading')?.getBoundingClientRect() ?? null;
            const text =
              body?.querySelector('.td-browser-text, .td-browser-result-snippet')?.getBoundingClientRect() ?? null;
            const download = body?.querySelector('.td-browser-download')?.getBoundingClientRect() ?? null;
            return {
              barSingleRow,
              bodyHeight: bodyRect?.height ?? 0,
              headingVisible:
                heading !== null &&
                bodyRect !== null &&
                heading.height > 0 &&
                heading.top >= bodyRect.top - 2 &&
                heading.bottom <= bodyRect.bottom + 2,
              textVisible: text !== null && bodyRect !== null && text.height > 0 && text.top >= bodyRect.top - 2,
              visibleLinks,
              hasDownload: download !== null,
              downloadVisible:
                download !== null &&
                bodyRect !== null &&
                download.height > 0 &&
                download.top >= bodyRect.top - 2 &&
                download.bottom <= bodyRect.bottom + 2,
            };
          });
          expect(web.barSingleRow, 'browser bar stays on one row').toBe(true);
          expect(web.bodyHeight, 'browser body has readable height').toBeGreaterThanOrEqual(80);
          expect(web.headingVisible, 'browser page heading is visible').toBe(true);
          expect(web.textVisible, 'browser page text is visible').toBe(true);
          expect(
            web.visibleLinks,
            'at least one page link or result is visible without scrolling',
          ).toBeGreaterThanOrEqual(1);
          if (web.hasDownload) {
            expect(web.downloadVisible, 'Save note button is visible without scrolling').toBe(true);
          }
        }
      });
    }

    for (const band of ['band-6-8', 'band-9-12'] as const) {
      test(`is-it-real (${band}) keeps picture, claim, clues, and one-line verdicts visible`, async ({
        context,
        page,
      }) => {
        const docs: Record<string, string> = {
          [documentNames.app]: JSON.stringify({
            ...appDocument.defaults(),
            firstLaunchDone: true,
            lastActiveProfileId: PROFILE,
          }),
          [documentNames.profiles]: JSON.stringify({
            version: 1,
            profiles: [{ id: PROFILE, avatarId: 'fox', colorId: 'sky', band }],
          }),
          [documentNames.settings(PROFILE)]: JSON.stringify(settingsDocument.defaults()),
          [documentNames.progress(PROFILE)]: JSON.stringify({
            ...progressDocument.defaults(),
            activities: { 'is-it-real': { difficulty: 1, recentRounds: [], daysPracticed: [] } },
          }),
        };
        await openTouchApp(context, page, databaseWith(docs), '?wkc-test&wkc-seed=7');
        await page.locator('.wk-home').waitFor();
        await page.evaluate(
          (hash) => {
            window.location.hash = hash;
          },
          `#${ACTIVITY_PATH('is-it-real')}`,
        );
        await page.locator('[data-activity="is-it-real"] .iir-picture').waitFor();

        const check = await page.evaluate(() => {
          const vh = window.innerHeight;
          const vw = window.innerWidth;
          const fits = (el: Element | null) => {
            if (!el) return false;
            const r = el.getBoundingClientRect();
            return (
              r.width > 0 && r.height > 0 && r.top >= -1 && r.left >= -1 && r.bottom <= vh + 1 && r.right <= vw + 1
            );
          };
          const notSure = document.querySelector('[data-verdict="not-sure"]');
          let notSureLines = 0;
          if (notSure) {
            const range = document.createRange();
            range.selectNodeContents(notSure);
            notSureLines = range.getClientRects().length;
          }
          return {
            picture: fits(document.querySelector('.iir-picture')),
            claim: fits(document.querySelector('.iir-claim-button')),
            clues: [...document.querySelectorAll('[data-clue]')].map((el) => fits(el)),
            verdicts: [...document.querySelectorAll('[data-verdict]')].map((el) => fits(el)),
            notSureLines,
          };
        });
        expect(check.picture, 'picture fits in viewport').toBe(true);
        expect(check.claim, 'claim caption fits in viewport').toBe(true);
        expect(check.clues, 'all clues fit in viewport').toEqual([true, true, true]);
        expect(check.verdicts, 'all verdicts fit in viewport').toEqual([true, true, true]);
        expect(check.notSureLines, 'Not sure yet stays on one line').toBe(1);
      });
    }
  });
}

test('the-toy-web desktop shows page text and links without clipping at 1280x800', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openLesson(page, { activity: 'the-toy-web', band: 'band-6-8', seed: 7, difficulty: 1 });
  await page.locator('.td-browser-body').waitFor();
  const check = await page.evaluate(() => {
    const body = document.querySelector('.td-browser-body');
    const bodyRect = body?.getBoundingClientRect() ?? null;
    const links = body
      ? [...body.querySelectorAll('.td-browser-link')].filter((el) => {
          const r = el.getBoundingClientRect();
          return bodyRect !== null && r.height > 0 && r.top >= bodyRect.top - 2 && r.bottom <= bodyRect.bottom + 2;
        }).length
      : 0;
    const totalLinks = body?.querySelectorAll('.td-browser-link').length ?? 0;
    const bar = document.querySelector('.td-browser-bar');
    const tops = bar ? [...bar.querySelectorAll('button, input')].map((el) => el.getBoundingClientRect().top) : [];
    const barSingleRow = tops.length > 0 && Math.max(...tops) - Math.min(...tops) <= 6;
    const winRect = document.querySelector('.td-window[data-app="browser"]')?.getBoundingClientRect() ?? null;
    const iconsClear = [...document.querySelectorAll('.td-icon')].every((icon) => {
      const r = icon.getBoundingClientRect();
      return winRect === null || r.left >= winRect.right - 1;
    });
    return { links, totalLinks, barSingleRow, iconsClear };
  });
  expect(check.barSingleRow, 'browser bar stays on one row').toBe(true);
  expect(check.iconsClear, 'desktop icons remain uncovered on desktop').toBe(true);
  expect(check.totalLinks).toBeGreaterThan(0);
  expect(check.links, 'all page links fit without bottom clipping').toBe(check.totalLinks);
});

test('is-it-real desktop keeps Not sure yet on one line at 1280x800', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript((value) => {
    const random = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = (array) => {
      if (array instanceof Uint32Array && array.length === 1) {
        array[0] = value;
        return array;
      }
      return random(array);
    };
  }, 7);
  await page.goto('/?wkc-test=1');
  await page.waitForFunction(() => window.wkcTest !== undefined);
  const documents: [DocumentName, unknown][] = [
    [documentNames.app, { ...appDocument.defaults(), firstLaunchDone: true, lastActiveProfileId: PROFILE }],
    [
      documentNames.profiles,
      { version: 1, profiles: [{ id: PROFILE, avatarId: 'fox', colorId: 'sky', band: 'band-6-8' }] },
    ],
    [documentNames.settings(PROFILE), settingsDocument.defaults()],
    [
      documentNames.progress(PROFILE),
      {
        ...progressDocument.defaults(),
        activities: { 'is-it-real': { difficulty: 1, recentRounds: [], daysPracticed: [] } },
      },
    ],
  ];
  for (const [name, value] of documents) {
    await page.evaluate(
      async ([documentName, body]) => {
        await window.wkcTest?.bridge.documents.write(documentName, body);
      },
      [name, JSON.stringify(value)] as const,
    );
  }
  await page.reload();
  await page.locator('.wk-home').waitFor();
  await page.evaluate(
    (hash) => {
      window.location.hash = hash;
    },
    `#${ACTIVITY_PATH('is-it-real')}`,
  );
  await page.locator('[data-verdict="not-sure"]').waitFor();
  const lines = await page.evaluate(() => {
    const el = document.querySelector('[data-verdict="not-sure"]');
    if (!el) return 0;
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getClientRects().length;
  });
  expect(lines).toBe(1);
});

for (const viewport of [
  { width: 1024, height: 640 },
  { width: 667, height: 375 },
]) {
  test(`count-it-and-chart-it keeps every row label, picture, and count inside its button at ${String(viewport.width)}x${String(viewport.height)} with larger, wider text`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto('/?wkc-test=1&seed=0');
    await page.waitForFunction(() => window.wkcTest !== undefined);
    const documents: [DocumentName, unknown][] = [
      [documentNames.app, { ...appDocument.defaults(), firstLaunchDone: true, lastActiveProfileId: PROFILE }],
      [
        documentNames.profiles,
        { version: 1, profiles: [{ id: PROFILE, avatarId: 'fox', colorId: 'sky', band: 'band-6-8' }] },
      ],
      [documentNames.settings(PROFILE), { ...settingsDocument.defaults(), textSize: 'larger', letterSpacing: 'wider' }],
      [
        documentNames.progress(PROFILE),
        {
          ...progressDocument.defaults(),
          activities: { 'count-it-and-chart-it': { difficulty: 3, recentRounds: [], daysPracticed: [] } },
        },
      ],
    ];
    for (const [name, value] of documents) {
      await page.evaluate(
        async ([documentName, body]) => {
          await window.wkcTest?.bridge.documents.write(documentName, body);
        },
        [name, JSON.stringify(value)] as const,
      );
    }
    await page.reload();
    await page.locator('.wk-home').waitFor();
    await page.evaluate(
      (hash) => {
        window.location.hash = hash;
      },
      `#${ACTIVITY_PATH('count-it-and-chart-it')}`,
    );
    await page.locator('[data-meadow-item]').first().waitFor();
    await page.evaluate(() => {
      document.documentElement.setAttribute('data-text-size', 'larger');
      document.documentElement.setAttribute('data-letter-spacing', 'wider');
    });
    const items = page.locator('[data-meadow-item]');
    const n = await items.count();
    for (let i = 0; i < n; i++) {
      await items.nth(i).click();
    }
    const issues = await page.evaluate(() =>
      [...document.querySelectorAll('.cic-chart-row')].flatMap((row) => {
        const rb = row.getBoundingClientRect();
        return [...row.querySelectorAll('.cic-row-head, .cic-row-head span, .cic-row-art, .cic-count-num')]
          .map((el) => ({ cls: el.className, text: el.textContent, cb: el.getBoundingClientRect() }))
          .filter(
            ({ cb }) =>
              cb.bottom > rb.bottom + 2 || cb.right > rb.right + 2 || cb.top < rb.top - 2 || cb.left < rb.left - 2,
          );
      }),
    );
    expect(issues).toEqual([]);
  });
}

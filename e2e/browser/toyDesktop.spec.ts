/** The toy desktop on a tablet and on a small screen with large text, in the browser build. */
import { existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACTIVITY_PATH } from '../../src/activityShell/paths.ts';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import type { Band } from '../../src/core/bands.ts';
import { documentNames, type DocumentName } from '../../src/core/platform/names.ts';
import { appDocument, progressDocument, settingsDocument } from '../../src/core/storage/schemas.ts';
import type { Locale } from '../../src/core/strings/locale.ts';
import { generateLevel as generateControls } from '../../src/features/toy-desktop/lessons/controls/level.ts';
import { generateLevel } from '../../src/features/toy-desktop/lessons/move-and-resize/level.ts';
import { ITEMS as SORTER_ITEMS } from '../../src/features/toy-desktop/lessons/teach-the-sorter/model.ts';
import { midWordBreaks } from '../support/phoneLayout.ts';
import { databaseWith, DEVICES, openTouchApp } from '../support/touchApp.ts';

const L1C_SHOTS = path.join(homedir(), '.cache', 'wild-kids-proposal', 'shots', 'l1c');

const PROFILE = 'e2e-child';

interface Start {
  readonly activity: string;
  readonly band: Band;
  readonly seed: number;
  readonly difficulty: number;
  readonly largeText?: boolean;
  readonly captions?: boolean;
  readonly language?: Locale;
}

/** Opens a lesson for a ready profile, with the round's seed and difficulty fixed. */
async function openLesson(
  page: Page,
  { activity, band, seed, difficulty, largeText = false, captions = false, language = 'en' }: Start,
): Promise<void> {
  const query = `?wkc-test=1&wkc-seed=${String(seed)}`;
  await page.goto(`/${query}`);
  await page.waitForFunction(() => window.wkcTest !== undefined);
  const text = largeText ? { textSize: 'larger', letterSpacing: 'wider' } : {};
  const caps = captions ? { captions: true } : {};
  const progress = { [activity]: { difficulty, recentRounds: [], daysPracticed: [] } };
  const documents: [DocumentName, unknown][] = [
    [documentNames.app, { ...appDocument.defaults(), firstLaunchDone: true, lastActiveProfileId: PROFILE, language }],
    [documentNames.profiles, { version: 1, profiles: [{ id: PROFILE, avatarId: 'fox', colorId: 'sky', band }] }],
    [documentNames.settings(PROFILE), { ...settingsDocument.defaults(), ...text, ...caps }],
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
  await page.goto(`/${query}#/`);
  await page.reload();
  await page.locator('.wk-home').waitFor();
  await page.evaluate(
    (hash) => {
      window.location.hash = hash;
    },
    `#${ACTIVITY_PATH(activity)}`,
  );
  await page.locator(`[data-activity="${activity}"] .wk-activity-stage`).waitFor();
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

const ENGLISH_SYSTEM_FOLDERS = ['Notes', 'Pictures', 'Music', 'Downloads', 'Paintings'];

const ES_TOY_ACTIVITIES: readonly {
  readonly activity: string;
  readonly band: Band;
  readonly difficulty: number;
  readonly desktop?: boolean;
  readonly openApp?: string;
}[] = [
  { activity: 'controls', band: 'band-9-12', difficulty: 6, desktop: true },
  { activity: 'copy-and-paste', band: 'band-6-8', difficulty: 3, desktop: true },
  { activity: 'count-it-and-chart-it', band: 'band-9-12', difficulty: 3 },
  { activity: 'files-and-folders', band: 'band-6-8', difficulty: 3, desktop: true },
  { activity: 'find-it', band: 'band-9-12', difficulty: 3, desktop: true },
  { activity: 'fix-it', band: 'band-6-8', difficulty: 5, desktop: true },
  { activity: 'in-and-out', band: 'band-6-8', difficulty: 3 },
  { activity: 'is-it-real', band: 'band-9-12', difficulty: 3 },
  { activity: 'menus', band: 'band-6-8', difficulty: 3, desktop: true },
  { activity: 'messages-and-strangers', band: 'band-9-12', difficulty: 3 },
  { activity: 'mine-yours-ask-first', band: 'band-6-8', difficulty: 3 },
  { activity: 'move-and-resize', band: 'band-6-8', difficulty: 8, desktop: true },
  { activity: 'one-click-or-two', band: 'band-6-8', difficulty: 3, desktop: true },
  { activity: 'open-and-close', band: 'band-6-8', difficulty: 8, desktop: true, openApp: 'first' },
  { activity: 'parts-of-a-computer', band: 'band-6-8', difficulty: 3 },
  { activity: 'person-or-computer', band: 'band-9-12', difficulty: 3 },
  { activity: 'pop-ups-and-tricks', band: 'band-9-12', difficulty: 3 },
  { activity: 'save-and-open', band: 'band-6-8', difficulty: 3, desktop: true },
  { activity: 'secrets-stay-secret', band: 'band-9-12', difficulty: 3 },
  { activity: 'switch-windows', band: 'band-6-8', difficulty: 3, desktop: true },
  { activity: 'teach-the-sorter', band: 'band-9-12', difficulty: 3 },
  { activity: 'the-toy-web', band: 'band-9-12', difficulty: 6, desktop: true },
  { activity: 'toy-computer-jobs', band: 'band-9-12', difficulty: 5, desktop: true, openApp: 'app:file-explorer' },
  { activity: 'toy-desktop-free-play', band: 'band-9-12', difficulty: 1, desktop: true, openApp: 'app:browser' },
  { activity: 'trash', band: 'band-6-8', difficulty: 3, desktop: true },
  { activity: 'undo-and-redo', band: 'band-6-8', difficulty: 3, desktop: true },
  { activity: 'wake-charge-sleep', band: 'band-6-8', difficulty: 3 },
];

async function checkSpanishToyScreen(page: Page, activity: string): Promise<string[]> {
  const problems: string[] = [];
  const broken = await midWordBreaks(page, '.td-icon-name, .td-menu, .td-task, .sl-button, .tts-box-header, .tts-card');
  for (const b of broken) problems.push(`mid-word break: ${b}`);

  const leaks = await page.evaluate((folders) => {
    const found: string[] = [];
    const nameEls = document.querySelectorAll(
      '.td-icon-name, .td-item-name, .td-list-name, .td-title-text, .td-task-text',
    );
    for (const el of nameEls) {
      const text = (el.textContent ?? '').trim();
      if (folders.includes(text)) found.push(`English folder name shown: ${text}`);
    }
    const addr = document.querySelector<HTMLInputElement>('.td-browser-address-input');
    if (addr) {
      const val = addr.value.trim().toLowerCase();
      if (val === 'start' || val.startsWith('search:')) {
        found.push(`English browser address shown: ${addr.value}`);
      }
    }
    return found;
  }, ENGLISH_SYSTEM_FOLDERS);
  problems.push(...leaks);

  const checks = await page.evaluate((id) => {
    const found: string[] = [];
    const stage = document.querySelector('.wk-activity-stage');
    if (!stage) return ['missing activity stage'];
    const sr = stage.getBoundingClientRect();
    const bottomLimit = Math.min(sr.bottom, window.innerHeight) + 2;

    if (id === 'pop-ups-and-tricks') {
      const popup = document.querySelector('.pt-popup, .pt-honest');
      if (!popup) {
        found.push('pop-up card missing');
      } else {
        const pr = popup.getBoundingClientRect();
        const body = popup.querySelector('.sl-body');
        if (pr.height < 60) found.push(`pop-up card too short (${Math.round(pr.height)}px)`);
        if (body && body.scrollHeight > body.clientHeight + 2 && body.clientHeight < 44) {
          found.push(`pop-up body clipped (${body.clientHeight}px of ${body.scrollHeight}px)`);
        }
        const desktop = document.querySelector('.pt-desktop');
        if (desktop) {
          const dr = desktop.getBoundingClientRect();
          if (pr.bottom > dr.bottom + 2) {
            found.push(`pop-up extends below desktop by ${Math.round(pr.bottom - dr.bottom)}px`);
          }
        }
      }
    }
    if (id === 'messages-and-strangers') {
      const buttons = [...document.querySelectorAll('.ms-choices button')];
      if (buttons.length === 0) found.push('no message answer buttons');
      for (const btn of buttons) {
        const br = btn.getBoundingClientRect();
        if (br.height < 30 || br.bottom > bottomLimit) {
          found.push(`answer button cut off: ${btn.textContent?.trim() ?? ''}`);
        }
      }
    }
    if (id === 'teach-the-sorter') {
      const cards = [...document.querySelectorAll('.tts-tray .tts-card')];
      const boxes = [...document.querySelectorAll('.tts-box')];
      const actions = document.querySelector('.tts-actions');
      const banner = document.querySelector('.tts-banner');
      // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs inside page.evaluate
      const overlaps = (a: Element, b: Element) => {
        const ar = a.getBoundingClientRect();
        const br = b.getBoundingClientRect();
        return (
          Math.min(ar.right, br.right) - Math.max(ar.left, br.left) > 2 &&
          Math.min(ar.bottom, br.bottom) - Math.max(ar.top, br.top) > 2
        );
      };
      for (const card of cards) {
        for (const target of boxes) {
          if (overlaps(card, target)) found.push(`sorter box covers card ${card.textContent?.trim() ?? ''}`);
        }
      }
      for (const target of boxes) {
        if (actions !== null && overlaps(actions, target)) found.push('sorter actions overlap box');
        if (banner !== null && overlaps(banner, target)) found.push('sorter banner overlaps box');
      }
    }

    for (const body of document.querySelectorAll('.td-window-body')) {
      const style = getComputedStyle(body);
      const sx = Math.max(0, body.scrollWidth - body.clientWidth);
      const sy = Math.max(0, body.scrollHeight - body.clientHeight);
      if (sx > 2) found.push(`window body horizontal overflow ${Math.round(sx)}px`);
      if (sy > 2 && style.overflowY !== 'auto' && style.overflowY !== 'scroll') {
        found.push(`window body clipped vertically ${Math.round(sy)}px`);
      }
    }

    const icons = [...document.querySelectorAll('.td-icon')].map((el) => ({
      name: (el.textContent ?? '').trim(),
      rect: el.getBoundingClientRect(),
    }));
    for (let i = 0; i < icons.length; i += 1) {
      for (let j = i + 1; j < icons.length; j += 1) {
        const a = icons[i];
        const b = icons[j];
        if (a === undefined || b === undefined) continue;
        const ox = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
        const oy = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
        if (ox > 2 && oy > 2) found.push(`desktop icons overlap: ${a.name} and ${b.name}`);
      }
    }
    return found;
  }, activity);
  problems.push(...checks);
  return problems;
}

function saveShot(page: Page, name: string): Promise<Buffer> {
  if (!existsSync(L1C_SHOTS)) mkdirSync(L1C_SHOTS, { recursive: true });
  return page.screenshot({ path: path.join(L1C_SHOTS, name) });
}

test.describe('Spanish toy desktop', () => {
  test.describe.configure({ mode: 'parallel' });

  const SCREENS = [
    { name: 'fitted phone', use: { ...DEVICES['iPhone landscape'], hasTouch: true, isMobile: true }, touch: true },
    { name: 'iPad', use: { width: 1180, height: 820 }, touch: false },
    { name: '1024x640', use: { width: 1024, height: 640 }, touch: false },
    { name: '1920x1080', use: { width: 1920, height: 1080 }, touch: false },
  ] as const;

  const SHOTS = new Set([
    'pop-ups-and-tricks',
    'messages-and-strangers',
    'teach-the-sorter',
    'the-toy-web',
    'toy-computer-jobs',
    'toy-desktop-free-play',
  ]);

  for (const screen of SCREENS) {
    test.describe(screen.name, () => {
      if (screen.touch) test.use(screen.use);
      else test.use({ viewport: screen.use });

      for (const mode of [
        { name: 'plain', max: false },
        { name: 'captions and larger wider text', max: true },
      ] as const) {
        test(`all 27 Toy computer activities fit in Spanish (${mode.name})`, async ({ context, page }) => {
          test.setTimeout(180_000);
          const failures: Record<string, string[]> = {};
          for (const lesson of ES_TOY_ACTIVITIES) {
            if (screen.touch) {
              const settings = mode.max
                ? {
                    ...settingsDocument.defaults(),
                    captions: true,
                    textSize: 'larger' as const,
                    letterSpacing: 'wider' as const,
                  }
                : settingsDocument.defaults();
              const docs: Record<string, string> = {
                [documentNames.app]: JSON.stringify({
                  ...appDocument.defaults(),
                  firstLaunchDone: true,
                  lastActiveProfileId: PROFILE,
                  language: 'es',
                }),
                [documentNames.profiles]: JSON.stringify({
                  version: 1,
                  profiles: [{ id: PROFILE, avatarId: 'fox', colorId: 'sky', band: lesson.band }],
                }),
                [documentNames.settings(PROFILE)]: JSON.stringify(settings),
                [documentNames.progress(PROFILE)]: JSON.stringify({
                  ...progressDocument.defaults(),
                  activities: {
                    [lesson.activity]: { difficulty: lesson.difficulty, recentRounds: [], daysPracticed: [] },
                  },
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
            } else {
              await openLesson(page, {
                activity: lesson.activity,
                band: lesson.band,
                seed: 7,
                difficulty: lesson.difficulty,
                largeText: mode.max,
                captions: mode.max,
                language: 'es',
              });
            }
            const READY_SELECTORS: Readonly<Record<string, string>> = {
              'count-it-and-chart-it': '.cic-board',
              'in-and-out': '.io-stage',
              'is-it-real': '.iir-picture',
              'messages-and-strangers': '.ms-choices button',
              'mine-yours-ask-first': '.sl-window',
              'parts-of-a-computer': '.poc-scene',
              'person-or-computer': '.poc-window',
              'pop-ups-and-tricks': '.pt-desktop',
              'secrets-stay-secret': '.sss-stage',
              'teach-the-sorter': '.tts-board',
              'wake-charge-sleep': '.wcs-stage',
            };
            if (lesson.desktop) await page.locator('.td-desktop[data-measured="true"]').waitFor();
            else {
              const ready =
                READY_SELECTORS[lesson.activity] ?? `[data-activity="${lesson.activity}"] .wk-activity-stage`;
              await page.locator(ready).first().waitFor();
            }
            if (lesson.openApp === 'first') await page.locator('[data-desktop-icon]').first().click();
            else if (lesson.openApp !== undefined)
              await page.locator(`[data-desktop-icon="${lesson.openApp}"]`).click();
            if (lesson.openApp !== undefined) await page.locator('[data-window]').first().waitFor();

            const wrong = await checkSpanishToyScreen(page, lesson.activity);
            if (wrong.length > 0) failures[lesson.activity] = wrong;

            if (
              mode.max &&
              SHOTS.has(lesson.activity) &&
              (screen.name === '1024x640' || screen.name === 'fitted phone')
            ) {
              const slug = screen.name.replaceAll(' ', '-');
              await saveShot(page, `${lesson.activity}-${slug}-max.png`);
            }
          }
          expect(failures).toEqual({});
        });
      }
    });
  }
});

// Reviewer repro: pop-ups-and-tricks at ages 6-8, level 1, seed 14 (funny video), with captions
// and the largest, widest text. Every choice's center must be reachable by scrolling the stage in
// both English and Spanish at 1024x640 and on a fitted 667x375 phone.
test.describe('pop-ups-and-tricks every choice reachable', () => {
  for (const language of ['en', 'es'] as const) {
    for (const screen of [
      { name: '1024x640', touch: false, viewport: { width: 1024, height: 640 } },
      { name: 'fitted 667x375 phone', touch: true, viewport: { width: 667, height: 375 } },
    ] as const) {
      test.describe(`${language} at ${screen.name}`, () => {
        test.use(
          screen.touch
            ? {
                viewport: screen.viewport,
                screen: screen.viewport,
                deviceScaleFactor: 2,
                hasTouch: true,
                isMobile: true,
              }
            : { viewport: screen.viewport },
        );

        test('every choice center is reachable and clickable', async ({ context, page }) => {
          if (screen.touch) {
            const settings = {
              ...settingsDocument.defaults(),
              captions: true,
              textSize: 'larger' as const,
              letterSpacing: 'wider' as const,
            };
            const docs: Record<string, string> = {
              [documentNames.app]: JSON.stringify({
                ...appDocument.defaults(),
                firstLaunchDone: true,
                lastActiveProfileId: PROFILE,
                language,
              }),
              [documentNames.profiles]: JSON.stringify({
                version: 1,
                profiles: [{ id: PROFILE, avatarId: 'fox', colorId: 'sky', band: 'band-6-8' }],
              }),
              [documentNames.settings(PROFILE)]: JSON.stringify(settings),
              [documentNames.progress(PROFILE)]: JSON.stringify({
                ...progressDocument.defaults(),
                activities: { 'pop-ups-and-tricks': { difficulty: 1, recentRounds: [], daysPracticed: [] } },
              }),
            };
            await openTouchApp(context, page, databaseWith(docs), '?wkc-test&wkc-seed=14');
            await page.locator('.wk-home').waitFor();
            await page.evaluate(
              (hash) => {
                window.location.hash = hash;
              },
              `#${ACTIVITY_PATH('pop-ups-and-tricks')}`,
            );
          } else {
            await openLesson(page, {
              activity: 'pop-ups-and-tricks',
              band: 'band-6-8',
              seed: 14,
              difficulty: 1,
              largeText: true,
              captions: true,
              language,
            });
          }
          await page.locator('.pt-popup, .pt-honest').first().waitFor();
          const choices = page.locator('.pt-actions button, .pt-tell, .pt-close');
          const count = await choices.count();
          expect(count).toBeGreaterThanOrEqual(3);
          for (let index = 0; index < count; index += 1) {
            const button = choices.nth(index);
            await button.scrollIntoViewIfNeeded();
            await button.click({ trial: true });
            const hit = await button.evaluate((el) => {
              const rect = el.getBoundingClientRect();
              const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
              return top !== null && (el.contains(top) || top.contains(el));
            });
            expect(hit, `${language} ${screen.name} choice #${String(index)} center reachable`).toBe(true);
          }
          await saveShot(page, `pop-ups-seed14-${language}-${screen.name.replaceAll(' ', '-')}.png`);
        });
      });
    }
  }
});

// Reviewer repro: teach-the-sorter at 1024x640 with larger, wider text, level 1, seed 0.
// Reversing every starter label triggers the full mislabeled banner and "Fix the labels" button;
// the boxes must keep their minimum height without overlapping the button or banner.
test.describe('teach-the-sorter reversed labels never overlap', () => {
  test.use({ viewport: { width: 1024, height: 640 } });

  for (const language of ['en', 'es'] as const) {
    test(`${language} at 1024x640 with larger wider text`, async ({ page }) => {
      await openLesson(page, {
        activity: 'teach-the-sorter',
        band: 'band-6-8',
        seed: 0,
        difficulty: 1,
        largeText: true,
        language,
      });
      await page.locator('.tts-tray .tts-card').first().waitFor();
      const ids = await page
        .locator('.tts-tray .tts-card')
        .evaluateAll((cards) => cards.map((card) => card.getAttribute('data-item') ?? ''));
      expect(ids.length).toBeGreaterThanOrEqual(4);
      for (const id of ids) {
        const entry = Object.entries(SORTER_ITEMS).find(([key]) => key === id);
        if (entry === undefined) throw new Error(`Unknown sorter item: ${id}`);
        const wrongBox = entry[1].label === 'fruit' ? 'not-fruit' : 'fruit';
        await page.locator(`.tts-tray .tts-card[data-item="${id}"]`).click();
        await page.locator(`.tts-box[data-box="${wrongBox}"]`).click();
      }
      await page.locator('[data-action="let-it-try"]').click();
      const fixButton = page.locator('[data-action="fix-labels"]');
      await expect(fixButton).toBeVisible();
      const overlaps = await page.evaluate(() => {
        const hits: string[] = [];
        const actions = document.querySelector('.tts-actions');
        const banner = document.querySelector('.tts-banner');
        const boxes = [...document.querySelectorAll('.tts-box, .tts-result-card')];
        // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs inside page.evaluate
        const collides = (a: Element, b: Element) => {
          const ar = a.getBoundingClientRect();
          const br = b.getBoundingClientRect();
          return (
            Math.min(ar.right, br.right) - Math.max(ar.left, br.left) > 2 &&
            Math.min(ar.bottom, br.bottom) - Math.max(ar.top, br.top) > 2
          );
        };
        for (const target of boxes) {
          if (actions !== null && collides(actions, target)) hits.push(`actions overlap ${target.className}`);
          if (banner !== null && collides(banner, target)) hits.push(`banner overlap ${target.className}`);
        }
        return hits;
      });
      expect(overlaps).toEqual([]);
      await fixButton.scrollIntoViewIfNeeded();
      await fixButton.click({ trial: true });
      await saveShot(page, `sorter-reversed-${language}-1024x640-max.png`);
    });
  }
});

// F25 finding 1: every off-side Fix it window leaves a full draggable title-bar target reachable
// by elementFromPoint, away from window buttons, across sizes, OS control sides, text sizes,
// captions, and seeds (including resize + minimize + restore).
async function measureHitRun(page: Page, windowId: string) {
  return page.evaluate((id) => {
    const desktop = document.querySelector<HTMLElement>('.td-desktop');
    const win = document.querySelector<HTMLElement>(`[data-window="${id}"]`);
    const title = win?.querySelector<HTMLButtonElement>('button.td-title') ?? null;
    if (desktop === null || win === null || title === null) {
      throw new Error(`Missing desktop, window, or title for ${id}`);
    }
    const deskRect = desktop.getBoundingClientRect();
    const titleRect = title.getBoundingClientRect();
    const probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;visibility:hidden;width:var(--wk-target-min)';
    const monitor = document.querySelector<HTMLElement>('.td-monitor') ?? desktop;
    monitor.append(probe);
    const targetPx = probe.getBoundingClientRect().width;
    probe.remove();

    const startX = Math.max(deskRect.left, titleRect.left);
    const endX = Math.min(deskRect.right, titleRect.right);
    const y = titleRect.top + titleRect.height / 2;
    let run = 0;
    let maxRun = 0;
    for (let x = Math.ceil(startX) + 0.5; x < endX - 0.5; x += 1) {
      const hit = document.elementFromPoint(x, y);
      const isTitle = hit !== null && (hit === title || title.contains(hit));
      if (isTitle) {
        run += 1;
        if (run > maxRun) maxRun = run;
      } else {
        run = 0;
      }
    }
    return {
      os: win.getAttribute('data-os'),
      targetPx,
      maxRun,
      deskRight: deskRect.right,
      titleLeft: titleRect.left,
      titleRight: titleRect.right,
    };
  }, windowId);
}

test.describe('fix-it off-side title bar hit tests (F25)', () => {
  for (const config of [
    {
      name: '1024x680->1024x640 mac largest captions wkc-seed 12 (right + frozen)',
      viewport: { width: 1024, height: 680 },
      shrinkTo: { width: 1024, height: 640 },
      os: 'mac' as const,
      touch: false,
      band: 'band-6-8' as Band,
      difficulty: 6,
      seed: 12,
      largeText: true,
      captions: true,
      minimizeAll: true,
    },
    {
      name: '1024x640 linux largest captions wkc-seed 28 (left empty controls)',
      viewport: { width: 1024, height: 640 },
      shrinkTo: null,
      os: 'linux' as const,
      touch: false,
      band: 'band-6-8' as Band,
      difficulty: 6,
      seed: 28,
      largeText: true,
      captions: true,
      minimizeAll: false,
    },
    {
      name: '1024x680->1024x640 linux largest captions wkc-seed 28 (minimize all, left empty controls)',
      viewport: { width: 1024, height: 680 },
      shrinkTo: { width: 1024, height: 640 },
      os: 'linux' as const,
      touch: false,
      band: 'band-6-8' as Band,
      difficulty: 6,
      seed: 28,
      largeText: true,
      captions: true,
      minimizeAll: true,
    },
    {
      name: '1024x680->1024x640 mac largest captions band-9-12 wkc-seed 12 (minimize all, right + frozen)',
      viewport: { width: 1024, height: 680 },
      shrinkTo: { width: 1024, height: 640 },
      os: 'mac' as const,
      touch: false,
      band: 'band-9-12' as Band,
      difficulty: 6,
      seed: 12,
      largeText: true,
      captions: true,
      minimizeAll: true,
    },
    {
      name: '1024x640 mac largest captions wkc-seed 3 (file-explorer right + frozen)',
      viewport: { width: 1024, height: 640 },
      shrinkTo: null,
      os: 'mac' as const,
      touch: false,
      band: 'band-6-8' as Band,
      difficulty: 6,
      seed: 3,
      largeText: true,
      captions: true,
      minimizeAll: false,
    },
    {
      name: '1024x640 linux largest captions wkc-seed 12 (right + frozen)',
      viewport: { width: 1024, height: 640 },
      shrinkTo: null,
      os: 'linux' as const,
      touch: false,
      band: 'band-6-8' as Band,
      difficulty: 6,
      seed: 12,
      largeText: true,
      captions: true,
      minimizeAll: false,
    },
    {
      name: '1366x640 mac standard wkc-seed 12 (right + frozen)',
      viewport: { width: 1366, height: 640 },
      shrinkTo: null,
      os: 'mac' as const,
      touch: false,
      band: 'band-6-8' as Band,
      difficulty: 6,
      seed: 12,
      largeText: false,
      captions: false,
      minimizeAll: false,
    },
    {
      name: '1920x1080 mac standard wkc-seed 12 (band-9-12 right + frozen)',
      viewport: { width: 1920, height: 1080 },
      shrinkTo: null,
      os: 'mac' as const,
      touch: false,
      band: 'band-9-12' as Band,
      difficulty: 6,
      seed: 12,
      largeText: false,
      captions: false,
      minimizeAll: false,
    },
    {
      name: '667x375 phone mac largest captions wkc-seed 12 (right + frozen)',
      viewport: { width: 667, height: 375 },
      shrinkTo: null,
      os: 'mac' as const,
      touch: true,
      band: 'band-6-8' as Band,
      difficulty: 6,
      seed: 12,
      largeText: true,
      captions: true,
      minimizeAll: false,
    },
    {
      name: '667x375 phone mac standard wkc-seed 12 (right + frozen)',
      viewport: { width: 667, height: 375 },
      shrinkTo: null,
      os: 'mac' as const,
      touch: true,
      band: 'band-6-8' as Band,
      difficulty: 6,
      seed: 12,
      largeText: false,
      captions: false,
      minimizeAll: false,
    },
    {
      name: '667x375 phone linux largest captions wkc-seed 3 (right + frozen)',
      viewport: { width: 667, height: 375 },
      shrinkTo: null,
      os: 'linux' as const,
      touch: true,
      band: 'band-6-8' as Band,
      difficulty: 6,
      seed: 3,
      largeText: true,
      captions: true,
      minimizeAll: false,
    },
    {
      name: '844x390 phone mac largest captions wkc-seed 12 (right + frozen)',
      viewport: { width: 844, height: 390 },
      shrinkTo: null,
      os: 'mac' as const,
      touch: true,
      band: 'band-6-8' as Band,
      difficulty: 6,
      seed: 12,
      largeText: true,
      captions: true,
      minimizeAll: false,
    },
  ]) {
    test(config.name, async ({ browser }) => {
      const platform = config.os === 'mac' ? 'MacIntel' : 'Linux x86_64';
      const context = await browser.newContext({
        viewport: config.viewport,
        hasTouch: config.touch,
        isMobile: config.touch,
        ...(config.os === 'mac'
          ? { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36' }
          : {}),
      });
      try {
        await context.addInitScript((plat) => {
          Object.defineProperty(navigator, 'platform', { get: () => plat });
        }, platform);
        const page = await context.newPage();
        if (config.touch) {
          const docs: Record<string, string> = {
            [documentNames.app]: JSON.stringify({
              ...appDocument.defaults(),
              firstLaunchDone: true,
              lastActiveProfileId: PROFILE,
            }),
            [documentNames.profiles]: JSON.stringify({
              version: 1,
              profiles: [{ id: PROFILE, avatarId: 'fox', colorId: 'sky', band: config.band }],
            }),
            [documentNames.settings(PROFILE)]: JSON.stringify({
              ...settingsDocument.defaults(),
              ...(config.largeText ? { textSize: 'larger', letterSpacing: 'wider' } : {}),
              ...(config.captions ? { captions: true } : {}),
            }),
            [documentNames.progress(PROFILE)]: JSON.stringify({
              ...progressDocument.defaults(),
              activities: { 'fix-it': { difficulty: config.difficulty, recentRounds: [], daysPracticed: [] } },
            }),
          };
          await openTouchApp(context, page, databaseWith(docs), `?wkc-test&wkc-seed=${String(config.seed)}`);
          await page.locator('.wk-home').waitFor();
          await page.evaluate(
            (hash) => {
              window.location.hash = hash;
            },
            `#${ACTIVITY_PATH('fix-it')}`,
          );
        } else {
          await openLesson(page, {
            activity: 'fix-it',
            band: config.band,
            seed: config.seed,
            difficulty: config.difficulty,
            largeText: config.largeText,
            captions: config.captions,
          });
        }
        await page.locator('.td-desktop[data-measured="true"]').waitFor();
        // Identify the off-side window (the one highlighted on title-bar or pushed outside desktop).
        const offSideId = await page.evaluate(() => {
          const desktop = document.querySelector<HTMLElement>('.td-desktop');
          if (desktop === null) throw new Error('missing desktop');
          const deskRect = desktop.getBoundingClientRect();
          for (const win of document.querySelectorAll<HTMLElement>('[data-window]')) {
            const rect = win.getBoundingClientRect();
            if (rect.left < deskRect.left - 1 || rect.right > deskRect.right + 1) {
              return win.getAttribute('data-window');
            }
          }
          return null;
        });
        expect(offSideId, 'expected an off-side window').not.toBeNull();
        if (offSideId === null) return;

        if (config.minimizeAll && config.shrinkTo !== null) {
          const allIds = await page
            .locator('[data-task-window]')
            .evaluateAll((buttons) => buttons.map((b) => b.getAttribute('data-task-window') ?? ''));
          for (const id of [offSideId, ...allIds.filter((other) => other !== offSideId)]) {
            const btn = page.locator(`[data-task-window="${id}"]`);
            if ((await btn.getAttribute('data-minimized')) === 'true') continue;
            if ((await btn.getAttribute('aria-current')) !== 'true') await btn.click();
            await btn.click();
            await expect(btn).toHaveAttribute('data-minimized', 'true');
          }
          expect(await page.locator('[data-window]').count()).toBe(0);
          await page.setViewportSize(config.shrinkTo);
          await page.waitForTimeout(200);
          const taskBtn = page.locator(`[data-task-window="${offSideId}"]`);
          await taskBtn.click();
          await expect(taskBtn).toHaveAttribute('data-minimized', 'false');
          await page.waitForTimeout(100);
        }

        const hit = await measureHitRun(page, offSideId);
        expect(hit.os).toBe(config.os);
        expect(
          hit.maxRun,
          `reachable title run ${String(hit.maxRun)}px < target ${String(hit.targetPx)}px (${JSON.stringify(hit)})`,
        ).toBeGreaterThanOrEqual(Math.floor(hit.targetPx));
      } finally {
        await context.close();
      }
    });
  }
});

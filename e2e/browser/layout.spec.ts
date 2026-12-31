import { existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACTIVITY_PATH, AREA_PATH } from '../../src/activityShell/paths.ts';
import { openAreasFor } from '../support/areas.ts';
import { BANDS, isBandAtLeast, visualBand, type Band } from '../../src/core/bands.ts';
import { DEV_GALLERY_PATH, HOME_PATH, PARENT_CORNER_PATH } from '../../src/app/paths.ts';
import { strings as firstLaunchStrings } from '../../src/app/first-launch/strings.ts';
import { strings as galleryStrings } from '../../src/app/gallery/strings.ts';
import { strings as profileStrings } from '../../src/app/profiles/strings.ts';
import { documentNames } from '../../src/core/platform/names.ts';
import { goTo, openBrowserApp } from '../support/browserProfile.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { firstPage, ON_PAGE } from '../support/pages.ts';
import { midWordBreaks } from '../support/phoneLayout.ts';
import { savedProfiles } from '../shell/shellSupport.ts';
import { databaseWith, DEVICES, openTouchApp } from '../support/touchApp.ts';

const L1C_SHOTS = path.join(homedir(), '.cache', 'wild-kids-proposal', 'shots', 'l1c');

/** Every window the area screens must work in: laptops, a tablet both ways, and a phone. */
const SIZES = [
  { width: 1366, height: 768 },
  { width: 1280, height: 720 },
  { width: 1024, height: 640 },
  { width: 1180, height: 820 },
  { width: 820, height: 1180 },
  { width: 844, height: 390 },
] as const;

/** The two sizes a screen at the largest text and spacing is checked at. */
const MAX_TEXT_SIZES = [
  { width: 1280, height: 720 },
  { width: 1024, height: 640 },
] as const;

const MAX_TEXT = { textSize: 'larger', letterSpacing: 'wider' } as const;

/** Picture choices are at least twice the band's smallest target. */
const LARGE_TARGET = { 'band-3-5': 144, 'band-6-8': 112, 'band-9-12': 88 } as const;

const sizeName = (size: { width: number; height: number }) => `${String(size.width)}x${String(size.height)}`;

const playedAt = (at: number) => ({ recentRounds: [{ mistakes: 0, hintsUsed: 0, at }], daysPracticed: ['2026-11-13'] });

/** Whether nothing on the screen can be scrolled into view, because nothing is out of it. */
async function expectNoScroll(page: Page, where: string): Promise<void> {
  const overflow = await page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll('.wk-screen-main, .wk-area, .wk-area-tabs, .wk-pages')].map(
      (element) => ({
        name: element.className,
        x: element.scrollWidth - element.clientWidth,
        y: element.scrollHeight - element.clientHeight,
      }),
    ),
  );
  expect(
    overflow.filter((box) => box.x > 1 || box.y > 1),
    `${where} scrolls`,
  ).toEqual([]);
}

/** Elements matched by `selector` that are shown, with whether each sits wholly inside the window. */
function shown(page: Page, selector: string, attribute: string) {
  return page.locator(selector).evaluateAll(
    (elements, name) =>
      elements
        .filter((element) => getComputedStyle(element).visibility !== 'hidden')
        .map((element) => {
          const box = element.getBoundingClientRect();
          return {
            id: element.getAttribute(name) ?? element.getAttribute('class') ?? '',
            width: box.width,
            height: box.height,
            inside:
              box.left >= -0.5 &&
              box.top >= -0.5 &&
              box.right <= window.innerWidth + 0.5 &&
              box.bottom <= window.innerHeight + 0.5,
          };
        }),
    attribute,
  );
}

const tiles = (page: Page) => shown(page, '[data-activity-tile], [data-step]', 'data-activity-tile');

/** Turns every page of the grid, and returns the tiles each showed. */
async function walkPages(page: Page, where: string, minimum: number): Promise<string[][]> {
  const next = page.locator('[data-pages="next"]');
  const pages: string[][] = [];
  for (;;) {
    const current = await tiles(page);
    expect(current.length, where).toBeGreaterThan(0);
    for (const tile of current) {
      expect(tile.inside, `${where} page ${String(pages.length + 1)}: ${tile.id} is inside the window`).toBe(true);
      expect(Math.min(tile.width, tile.height), `${where} ${tile.id}`).toBeGreaterThanOrEqual(minimum);
    }
    await expectNoScroll(page, where);
    pages.push(current.map((tile) => tile.id));
    if (!(await next.isVisible()) || (await next.getAttribute('aria-disabled')) === 'true') return pages;
    await next.click();
  }
}

test.describe('area screens', () => {
  for (const band of BANDS) {
    test(`every activity is on a page that needs no scrolling at ${band}`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.setViewportSize(SIZES[0]);
      await openBrowserApp(page, { band, progress: { 'count-the-flowers': playedAt(1) } });
      for (const size of SIZES) {
        await page.setViewportSize(size);
        for (const area of openAreasFor(band)) {
          await goTo(page, AREA_PATH(area), `.wk-area-screen[data-area="${area}"] ${ON_PAGE}`);
          await firstPage(page);
          const where = `${band} ${area} ${sizeName(size)}`;
          const tabs = page.locator('[data-group-tab]');
          const tabCount = await tabs.count();
          const all: string[] = [];
          if (tabCount > 1) {
            for (let index = 0; index < tabCount; index += 1) {
              await tabs.nth(index).click();
              all.push(
                ...(await page
                  .locator('[data-activity-tile]')
                  .evaluateAll((elements) =>
                    elements.map((element) => element.getAttribute('data-activity-tile') ?? ''),
                  )),
              );
            }
            await tabs.first().click();
            await firstPage(page);
          } else {
            all.push(
              ...(await page
                .locator('[data-activity-tile]')
                .evaluateAll((elements) =>
                  elements.map((element) => element.getAttribute('data-activity-tile') ?? ''),
                )),
            );
          }
          const pages = await walkPages(page, where, LARGE_TARGET[visualBand(band)]);
          expect(pages.flat(), where).toEqual(all);
          await firstPage(page);
        }
      }
    });
  }

  test('keeps the page and the tile just played across a visit to an activity', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openBrowserApp(page, { band: 'band-3-5' });
    await goTo(page, AREA_PATH('early-learning'), ON_PAGE);
    const first = (await tiles(page)).map((tile) => tile.id);
    await page.locator('[data-pages="next"]').click();
    const second = (await tiles(page)).map((tile) => tile.id);
    expect(second).not.toEqual(first);

    const played = second.at(-1) ?? '';
    await page.locator(`[data-activity-tile="${played}"]`).click();
    await expect(page.locator(`[data-activity="${played}"]`).first()).toBeVisible();
    await page.locator('[data-control="exit"]').click();
    await expect(page.locator(`[data-activity-tile="${played}"]`)).toBeVisible();
    expect((await tiles(page)).map((tile) => tile.id)).toEqual(second);

    // A rotated tablet lays the pages out again and still shows that tile.
    await page.setViewportSize({ width: 820, height: 1180 });
    await expect(page.locator(`[data-activity-tile="${played}"]`)).toBeVisible();
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.locator(`[data-activity-tile="${played}"]`)).toBeVisible();
    // Leaving for the meadow and coming back keeps the place too.
    await page.locator('[data-control="exit"]').click();
    await goTo(page, AREA_PATH('early-learning'), ON_PAGE);
    await expect(page.locator(`[data-activity-tile="${played}"]`)).toBeVisible();
  });

  test.describe('on a touch screen', () => {
    test.use({ hasTouch: true, viewport: { width: 1180, height: 820 } });

    test('turns the page with a sideways swipe and opens nothing by it', async ({ page, context }) => {
      await openBrowserApp(page, { band: 'band-3-5' });
      await goTo(page, AREA_PATH('early-learning'), ON_PAGE);
      const first = (await tiles(page)).map((tile) => tile.id);
      const session = await context.newCDPSession(page);
      const swipe = async (from: number, to: number) => {
        const box = await page.locator(`[data-activity-tile="${(await tiles(page))[1]?.id ?? ''}"]`).boundingBox();
        const y = (box?.y ?? 0) + 40;
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from, y }] });
        for (let step = 1; step <= 6; step++) {
          const x = from + ((to - from) * step) / 6;
          await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
        }
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      };
      await swipe(800, 300);
      await expect.poll(async () => (await tiles(page)).map((tile) => tile.id)).not.toEqual(first);
      await expect(page).toHaveURL(/#\/area\/early-learning$/);
      await swipe(300, 800);
      await expect.poll(async () => (await tiles(page)).map((tile) => tile.id)).toEqual(first);
      await expect(page).toHaveURL(/#\/area\/early-learning$/);
    });
  });

  test('shows the last few games played as pictures, newest first', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await openBrowserApp(page, {
      band: 'band-6-8',
      progress: {
        'letter-sounds': playedAt(10),
        'count-the-flowers': playedAt(40),
        jigsaw: playedAt(20),
        mazes: playedAt(30),
      },
    });
    await goTo(page, AREA_PATH('early-learning'), '[data-recent-tile]');
    const recent = page.locator('[data-recent-tile]');
    await expect(recent).toHaveCount(3);
    expect(await recent.evaluateAll((all) => all.map((one) => one.getAttribute('data-recent-tile')))).toEqual([
      'count-the-flowers',
      'mazes',
      'jigsaw',
    ]);
    // Pictures only: no count, no words.
    await expect(recent.first()).toHaveText('');
    await expectAccessible(page);
    await recent.first().click();
    await expect(page.locator('[data-activity="count-the-flowers"]').first()).toBeVisible();

    // An area with nothing played has no row.
    await goTo(page, AREA_PATH('computer-skills'), ON_PAGE);
    await expect(page.locator('[data-recent-tile]')).toHaveCount(0);
  });

  test('grows the tiles with a large window, never below the laptop size', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openBrowserApp(page, { band: 'band-3-5' });
    await goTo(page, AREA_PATH('robot-painter'), ON_PAGE);
    const picture = page.locator('[data-activity-tile] img').first();
    const laptop = await picture.boundingBox();
    expect(laptop?.width).toBeGreaterThanOrEqual(129);
    await page.setViewportSize({ width: 2560, height: 1440 });
    await expect.poll(async () => (await picture.boundingBox())?.width).toBeGreaterThanOrEqual(190);
    await expectNoScroll(page, 'robot painter at 2560x1440');
  });
});

/** Labels of the home map that leave the window or lie under a control or another label. */
async function coveredLabels(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const boxes = [...document.querySelectorAll('.wk-home-place-label, .wk-home .wk-button, .wk-home-place-picture')]
      // The youngest band's names are clipped away, so there is nothing of theirs to cover.
      .filter((element) => getComputedStyle(element).clipPath === 'none')
      .map((element) => ({
        name: element.textContent || element.getAttribute('aria-label') || element.className,
        label: element.classList.contains('wk-home-place-label'),
        picture: element.classList.contains('wk-home-place-picture'),
        box: element.getBoundingClientRect(),
      }));
    const outside = boxes
      .filter(({ label, picture }) => label || picture)
      .filter(
        ({ box }) =>
          box.left < -0.5 || box.top < -0.5 || box.right > innerWidth + 0.5 || box.bottom > innerHeight + 0.5,
      )
      .map(({ name }) => `${name} leaves the window`);
    const others = boxes.filter(({ picture }) => !picture);
    const met = others.flatMap((one, index) =>
      others
        .slice(index + 1)
        .filter(
          (two) =>
            (one.label || two.label) &&
            one.box.left < two.box.right - 0.5 &&
            two.box.left < one.box.right - 0.5 &&
            one.box.top < two.box.bottom - 0.5 &&
            two.box.top < one.box.bottom - 0.5,
        )
        .map((two) => `${one.name} meets ${two.name}`),
    );
    return [...outside, ...met];
  });
}

test.describe('home map', () => {
  test("grows the oldest band's place cards with a large window", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await openBrowserApp(page, { band: 'band-9-12' });
    const picture = page.locator('.wk-home-place-picture').first();
    const laptop = await picture.boundingBox();
    await page.setViewportSize({ width: 2560, height: 1440 });
    await expect.poll(async () => (await picture.boundingBox())?.width).toBeGreaterThan((laptop?.width ?? 0) * 1.3);
  });

  for (const band of BANDS) {
    test(`no control covers a place's name at any text size at ${band}`, async ({ page }) => {
      test.setTimeout(60_000);
      for (const textSize of ['standard', 'large', 'larger'] as const) {
        const letterSpacing = textSize === 'larger' ? 'wider' : 'standard';
        await page.setViewportSize(SIZES[0]);
        await openBrowserApp(page, { band, settings: { textSize, letterSpacing } });
        for (const size of SIZES) {
          // A phone at the largest text is too small for five long names; 1024 by 640 is the floor.
          if (textSize !== 'standard' && size.height < 640) continue;
          await page.setViewportSize(size);
          expect(await coveredLabels(page), `${textSize} ${sizeName(size)}`).toEqual([]);
          await expectNoScroll(page, `home ${textSize} ${sizeName(size)}`);
        }
      }
      await expectAccessible(page);
    });
  }
});

/** Controls of the header that lie on each other or outside the window. */
async function headerProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const parts = [...document.querySelectorAll('.wk-screen-bar .wk-button, .wk-screen-bar .wk-instruction-text')]
      .map((element) => ({ name: element.textContent || element.getAttribute('aria-label') || '', element }))
      .map(({ name, element }) => ({ name, box: element.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 2);
    return parts.flatMap(({ name, box }, index) => {
      const outside = box.left < -0.5 || box.right > innerWidth + 0.5 || box.top < -0.5;
      const met = parts
        .slice(index + 1)
        .filter(
          (other) =>
            box.left < other.box.right - 0.5 &&
            other.box.left < box.right - 0.5 &&
            box.top < other.box.bottom - 0.5 &&
            other.box.top < box.bottom - 0.5,
        );
      return [...(outside ? [`${name} leaves the window`] : []), ...met.map((other) => `${name} meets ${other.name}`)];
    });
  });
}

test.describe('largest text and spacing', () => {
  for (const band of BANDS) {
    test(`home, areas, header, and step picker fit at ${band}`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.setViewportSize(MAX_TEXT_SIZES[0]);
      await openBrowserApp(page, {
        band,
        settings: MAX_TEXT,
        progress: {
          'count-the-flowers': playedAt(1),
          'typing-course': { recentRounds: [], daysPracticed: ['2026-11-13'], furthestStep: 19 },
        },
      });
      for (const size of MAX_TEXT_SIZES) {
        await page.setViewportSize(size);
        await goTo(page, HOME_PATH, '[data-place]');
        expect(await headerProblems(page), `home ${sizeName(size)}`).toEqual([]);
        await expectNoScroll(page, `home ${sizeName(size)}`);
        for (const area of openAreasFor(band)) {
          await goTo(page, AREA_PATH(area), `.wk-area-screen[data-area="${area}"] ${ON_PAGE}`);
          await firstPage(page);
          expect(await headerProblems(page), `${area} ${sizeName(size)}`).toEqual([]);
          await walkPages(page, `${band} ${area} ${sizeName(size)}`, LARGE_TARGET[visualBand(band)]);
        }
        if (isBandAtLeast(band, 'band-9-12')) {
          await goTo(page, ACTIVITY_PATH('typing-course'), `[data-screen="steps"] ${ON_PAGE}`);
          await firstPage(page);
          await walkPages(page, `typing steps ${sizeName(size)}`, LARGE_TARGET[visualBand(band)]);
        }
      }
    });
  }
});

test('a step picker shows each number once and every step on some page', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 640 });
  await openBrowserApp(page, {
    band: 'band-9-12',
    progress: { 'typing-course': { recentRounds: [], daysPracticed: ['2026-11-13'], furthestStep: 19 } },
  });
  await goTo(page, ACTIVITY_PATH('typing-course'), `[data-screen="steps"] ${ON_PAGE}`);
  // The furthest step is the one in view.
  await expect(page.locator('[data-step="19"]')).toBeVisible();
  const seen = await page
    .locator('[data-step="19"]')
    .evaluate((tile) =>
      [...tile.querySelectorAll('span')]
        .filter((span) => span.children.length === 0 && span.getBoundingClientRect().width > 2)
        .map((span) => span.textContent),
    );
  expect(seen.filter((text) => text === '20')).toHaveLength(1);
  await firstPage(page);
  expect((await walkPages(page, 'typing steps', LARGE_TARGET['band-9-12'])).flat()).toHaveLength(20);
});

/** Activities whose shared or own stylesheet once laid them out wrong. */
test('Times tables shows its things when it is the first thing a child opens', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openBrowserApp(page, { band: 'band-6-8' });
  await goTo(page, ACTIVITY_PATH('times-tables'), '.times-board[data-show="array"] .times-array img');
  const smallest = await page
    .locator('.times-array img')
    .evaluateAll((all) => Math.min(...all.map((one) => one.getBoundingClientRect().width)));
  expect(smallest).toBeGreaterThanOrEqual(24);
});

test('Picture sudoku stands in the middle of its stage', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  const band: Band = 'band-3-5';
  await openBrowserApp(page, { band });
  await goTo(page, ACTIVITY_PATH('picture-sudoku'), '.ps-grid');
  const stage = await page.locator('.ps-stage').boundingBox();
  const grid = await page.locator('.ps-grid').boundingBox();
  const palette = await page.locator('.ps-palette').boundingBox();
  if (stage === null || grid === null || palette === null) throw new Error('Picture sudoku did not lay out.');
  const left = grid.x - stage.x;
  const right = stage.x + stage.width - (palette.x + palette.width);
  expect(Math.abs(left - right)).toBeLessThanOrEqual(8);
});

test('the first area is loaded while the meadow waits', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', (request) => scripts.push(new URL(request.url()).pathname));
  await openBrowserApp(page, { band: 'band-3-5' });
  await expect.poll(() => scripts.some((scriptPath) => /\/AreaScreen-[\w-]+\.js$/.test(scriptPath))).toBe(true);
});

const SPANISH_MAX = { captions: true, textSize: 'larger', letterSpacing: 'wider' } as const;

/** Text inside a bordered home map label bubble that spills past its own pill box. */
function spilledLabelBubbles(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    const range = document.createRange();
    for (const label of document.querySelectorAll('.wk-home-place-label')) {
      const style = getComputedStyle(label);
      if (style.clipPath !== 'none') continue;
      // Transparent card labels (ages 9-12) have no bubble border to overflow horizontally; still
      // check horizontal spill against the label box.
      const hasBubble = Number.parseFloat(style.borderTopWidth) > 0;
      const box = label.getBoundingClientRect();
      range.selectNodeContents(label);
      for (const rect of range.getClientRects()) {
        if (rect.width < 1 || rect.height < 1) continue;
        const outsideX = rect.left < box.left - 2 || rect.right > box.right + 2;
        const outsideY = hasBubble && (rect.top < box.top - 2 || rect.bottom > box.bottom + 2);
        if (outsideX || outsideY) {
          out.push(`${label.textContent?.trim() ?? ''} spills its bubble`);
          break;
        }
      }
    }
    return out;
  });
}

function saveShot(page: Page, name: string): Promise<Buffer> {
  if (!existsSync(L1C_SHOTS)) mkdirSync(L1C_SHOTS, { recursive: true });
  return page.screenshot({ path: path.join(L1C_SHOTS, name) });
}

test.describe('Spanish shell, home, area, step picker, and parent corner', () => {
  test.describe.configure({ mode: 'parallel' });

  for (const mode of [
    { name: 'plain', settings: {} },
    { name: 'captions and larger wider text', settings: SPANISH_MAX },
  ] as const) {
    for (const size of [
      { width: 1024, height: 640 },
      { width: 1180, height: 820 },
      { width: 1920, height: 1080 },
    ] as const) {
      test(`meadow bubble map fits in Spanish at ${sizeName(size)} (${mode.name})`, async ({ page }) => {
        await page.setViewportSize(size);
        await openBrowserApp(page, {
          band: 'band-6-8',
          language: 'es',
          settings: mode.settings,
        });
        await goTo(page, HOME_PATH, '[data-place]');
        expect(await coveredLabels(page), `es meadow covered ${sizeName(size)} ${mode.name}`).toEqual([]);
        expect(await spilledLabelBubbles(page), `es meadow bubbles ${sizeName(size)} ${mode.name}`).toEqual([]);
        expect(await midWordBreaks(page, '.wk-home-place-label'), `es meadow breaks ${sizeName(size)}`).toEqual([]);
        if (size.width === 1024 && mode.name !== 'plain') {
          await saveShot(page, 'home-meadow-es-1024x640-max.png');
        }
      });

      test(`home, areas, step picker, and shell fit at ${sizeName(size)} (${mode.name})`, async ({ page }) => {
        test.setTimeout(90_000);
        await page.setViewportSize(size);
        await openBrowserApp(page, {
          band: 'band-9-12',
          language: 'es',
          settings: mode.settings,
          progress: {
            'pop-the-seed-pods': playedAt(1),
            'typing-course': { recentRounds: [], daysPracticed: ['2026-11-13'], furthestStep: 19 },
          },
        });
        await goTo(page, HOME_PATH, '[data-place]');
        expect(await coveredLabels(page), `es home covered ${sizeName(size)} ${mode.name}`).toEqual([]);
        expect(await spilledLabelBubbles(page), `es home bubbles ${sizeName(size)} ${mode.name}`).toEqual([]);
        expect(await midWordBreaks(page, '.wk-home-place-label'), `es home breaks ${sizeName(size)}`).toEqual([]);
        expect(await headerProblems(page), `es home header ${sizeName(size)}`).toEqual([]);
        await expectNoScroll(page, `es home ${sizeName(size)} ${mode.name}`);
        if (size.width === 1024 && mode.name !== 'plain') {
          await saveShot(page, 'home-es-1024x640-max.png');
        }
        if (size.width === 1920 && mode.name === 'plain') {
          await saveShot(page, 'home-es-1920x1080.png');
        }

        for (const area of ['computer-skills', 'toy-desktop'] as const) {
          await goTo(page, AREA_PATH(area), `.wk-area-screen[data-area="${area}"] ${ON_PAGE}`);
          await firstPage(page);
          expect(await headerProblems(page), `es ${area} header ${sizeName(size)}`).toEqual([]);
          expect(
            await midWordBreaks(page, '[data-activity-tile], .wk-area-title'),
            `es ${area} breaks ${sizeName(size)}`,
          ).toEqual([]);
          await walkPages(page, `es ${area} ${sizeName(size)} ${mode.name}`, LARGE_TARGET['band-9-12']);
          if (size.width === 1024 && mode.name !== 'plain' && area === 'toy-desktop') {
            await saveShot(page, 'area-td-es-1024x640-max.png');
          }
          if (area === 'computer-skills') {
            const recentIssues = await page.evaluate(() => {
              const found: string[] = [];
              for (const tile of document.querySelectorAll('.wk-lately-tile')) {
                const tr = tile.getBoundingClientRect();
                const img = tile.querySelector('img');
                if (img !== null) {
                  const ir = img.getBoundingClientRect();
                  const dx = Math.abs(ir.left + ir.width / 2 - (tr.left + tr.width / 2));
                  const dy = Math.abs(ir.top + ir.height / 2 - (tr.top + tr.height / 2));
                  if (dx > 2 || dy > 2) found.push(`recent image off center (${dx.toFixed(1)}, ${dy.toFixed(1)})`);
                }
                const badge = tile.querySelector('.wk-lang-badge');
                if (badge !== null) {
                  const br = badge.getBoundingClientRect();
                  const bx = Math.abs(br.left + br.width / 2 - (tr.left + tr.width / 2));
                  if (bx > 2) found.push(`recent badge off center (${bx.toFixed(1)})`);
                  if (br.top < tr.bottom - 1)
                    found.push(`recent badge overlaps circle by ${(tr.bottom - br.top).toFixed(1)}px`);
                }
              }
              return found;
            });
            expect(recentIssues, `es ${area} recent tile ${sizeName(size)} ${mode.name}`).toEqual([]);
            if (size.width === 1024 && mode.name !== 'plain') {
              await saveShot(page, 'area-cs-recent-es-1024x640-max.png');
            }
          }
        }

        await goTo(page, ACTIVITY_PATH('typing-course'), `[data-screen="steps"] ${ON_PAGE}`);
        await firstPage(page);
        await walkPages(page, `es typing steps ${sizeName(size)} ${mode.name}`, LARGE_TARGET['band-9-12']);

        // Open parent corner in Spanish via route and verify tabs do not overflow or break mid-word.
        await page.evaluate((hash) => {
          window.location.hash = hash;
        }, `#${PARENT_CORNER_PATH}`);
        const gateWords = page.getByTestId('gate-words');
        await expect(gateWords).toBeVisible();
        const words = ((await gateWords.textContent()) ?? '').trim().split(/\s+/);
        const esDigits: Readonly<Record<string, string>> = {
          cero: '0',
          uno: '1',
          dos: '2',
          tres: '3',
          cuatro: '4',
          cinco: '5',
          seis: '6',
          siete: '7',
          ocho: '8',
          nueve: '9',
        };
        const pin = words.map((w) => esDigits[w.toLowerCase()] ?? '').join('');
        await page.locator('input').first().fill(pin);
        await page
          .locator('[role="dialog"] button[type="submit"], [role="dialog"] .wk-button[data-variant="primary"]')
          .first()
          .click();
        await expect(page.locator('[role="tab"]').first()).toBeVisible();
        expect(await midWordBreaks(page, '[role="tab"], h1'), `es parent corner breaks ${sizeName(size)}`).toEqual([]);
        const overflow = await page.evaluate(() =>
          Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
        );
        expect(overflow, `es parent corner x overflow ${sizeName(size)}`).toBeLessThanOrEqual(1);
        if (size.width === 1024 && mode.name !== 'plain') {
          await saveShot(page, 'parent-corner-es-1024x640-max.png');
        }
      });
    }
  }

  test.describe('fitted phone', () => {
    test.use({ ...DEVICES['iPhone landscape'], hasTouch: true, isMobile: true });

    for (const mode of [
      { name: 'plain', settings: {} },
      { name: 'captions and larger wider text', settings: SPANISH_MAX },
    ] as const) {
      test(`Spanish home and areas fit on fitted iPhone (${mode.name})`, async ({ context, page }) => {
        const profile = { id: 'es-phone', avatarId: 'fox', colorId: 'sky', band: 'band-9-12' as const };
        const saved = databaseWith({
          ...savedProfiles([profile], profile.id, mode.settings, 'es'),
          [documentNames.progress(profile.id)]: JSON.stringify({ version: 2, activities: {} }),
        });
        await openTouchApp(context, page, saved, '?wkc-test&wkc-seed=7');
        await expect(page.locator('.wk-home')).toBeVisible();
        expect(await coveredLabels(page), `es phone home covered ${mode.name}`).toEqual([]);
        expect(await spilledLabelBubbles(page), `es phone home bubbles ${mode.name}`).toEqual([]);
        expect(await midWordBreaks(page, '.wk-home-place-label'), `es phone home breaks ${mode.name}`).toEqual([]);
        if (mode.name !== 'plain') await saveShot(page, 'home-es-iphone-max.png');
        else await saveShot(page, 'home-es-iphone.png');

        for (const area of ['computer-skills', 'toy-desktop'] as const) {
          await goTo(page, AREA_PATH(area), `.wk-area-screen[data-area="${area}"] ${ON_PAGE}`);
          await firstPage(page);
          expect(await headerProblems(page), `es phone ${area} header ${mode.name}`).toEqual([]);
          expect(await midWordBreaks(page, '[data-activity-tile]'), `es phone ${area} breaks ${mode.name}`).toEqual([]);
          await walkPages(page, `es phone ${area} ${mode.name}`, LARGE_TARGET['band-9-12']);
        }
      });
    }
  });
});

test.describe('six-place home map and four age bands', () => {
  test('six-place home map fits at phone, 1024 by 640, and 1920 by 1080', async ({ page }) => {
    const outDir = path.join(process.cwd(), 'reports', 'screens', 'band-13-17');
    mkdirSync(outDir, { recursive: true });
    await page.goto('/?wkc-test');
    await page.evaluate((hash) => {
      window.location.hash = hash;
    }, `#${DEV_GALLERY_PATH}`);
    await page.getByRole('radio', { name: galleryStrings['band-13-17'].text }).click({ force: true });
    await page.getByRole('radio', { name: galleryStrings['view-map'].text }).click({ force: true });
    await expect(page.locator('html')).toHaveAttribute('data-age-band', 'band-13-17');
    await expect(page.getByRole('heading', { level: 1, name: galleryStrings.title.text })).toHaveCount(0);
    for (const size of [
      { width: 844, height: 390 },
      { width: 1024, height: 640 },
      { width: 1920, height: 1080 },
    ] as const) {
      await page.setViewportSize(size);
      const places = page.getByRole('navigation', { name: galleryStrings.meadow.text }).getByRole('button');
      await expect(places).toHaveCount(6);
      const boxes = await places.evaluateAll((elements) =>
        elements.map((element) => {
          const box = element.getBoundingClientRect();
          return {
            left: box.left,
            top: box.top,
            right: box.right,
            bottom: box.bottom,
            width: box.width,
            height: box.height,
          };
        }),
      );
      for (const [index, box] of boxes.entries()) {
        expect(box.left).toBeGreaterThanOrEqual(-0.5);
        expect(box.top).toBeGreaterThanOrEqual(-0.5);
        expect(box.right).toBeLessThanOrEqual(size.width + 0.5);
        expect(box.bottom).toBeLessThanOrEqual(size.height + 0.5);
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
        for (const other of boxes.slice(index + 1)) {
          const overlaps =
            box.left < other.right - 0.5 &&
            other.left < box.right - 0.5 &&
            box.top < other.bottom - 0.5 &&
            other.top < box.bottom - 0.5;
          expect(overlaps, `places overlap at ${sizeName(size)}`).toBe(false);
        }
      }
      await expectAccessible(page);
      await page.screenshot({ path: path.join(outDir, `home-map-6places-browser-${sizeName(size)}.png`) });
    }
  });

  test('first launch age-band step shows four choices cleanly at phone, tablet, and desktop', async ({ page }) => {
    const outDir = path.join(process.cwd(), 'reports', 'screens', 'band-3-5');
    mkdirSync(outDir, { recursive: true });
    for (const size of [
      { width: 844, height: 390 },
      { width: 820, height: 1180 },
      { width: 1280, height: 800 },
    ] as const) {
      await page.setViewportSize(size);
      await page.goto('/?wkc-test');
      await page.locator('[data-language-choice="en"]').click();
      await page.getByRole('radio', { name: profileStrings['avatar-fox'].text }).click({ force: true });
      await page.getByRole('button', { name: firstLaunchStrings.next.text }).click();
      await page.getByRole('radio', { name: profileStrings['color-sky'].text }).click({ force: true });
      await page.getByRole('button', { name: firstLaunchStrings.next.text }).click();
      await expect(page.getByRole('heading', { level: 1, name: firstLaunchStrings.bandHeading.text })).toBeVisible();
      await expect(page.getByRole('radio')).toHaveCount(4);
      const overflowX = await page.evaluate(() =>
        Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      );
      expect(overflowX, `first-launch band x overflow at ${sizeName(size)}`).toBeLessThanOrEqual(1);
      await expectAccessible(page);
      await page.screenshot({ path: path.join(outDir, `first-launch-band-browser-${sizeName(size)}.png`) });
    }
  });
});

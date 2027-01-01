import { expect, test, type Page } from '@playwright/test';
import type { Band, VisualBand } from '../../src/core/bands.ts';
import { PAINT_BOOK_PATH, PAINT_STICKERS_PATH, PAINT_STUDIO_PATH } from '../../src/features/paint-studio/paths.ts';
import { strings as bookStrings } from '../../src/features/paint-studio/book/strings.ts';
import { strings as stickerStrings } from '../../src/features/paint-studio/stickers/strings.ts';
import { strings as paintStrings } from '../../src/features/paint-studio/strings.ts';
import { call, waitForBridge } from '../bridge/contract.ts';
import { openRoute } from '../paint/studioSupport.ts';
import { homeMap, savedProfiles } from '../shell/shellSupport.ts';
import { FIXTURE_PROFILE } from '../support/launchApp.ts';

async function openWorkAs(page: Page, path: string, readySelector: string, band: Band) {
  const profile = { ...FIXTURE_PROFILE, band };
  await page.goto('/?wkc-test=1');
  await waitForBridge(page);
  for (const [name, text] of Object.entries(savedProfiles([profile], profile.id))) {
    expect(await call(page, 'documents.write', name, text)).toMatchObject({ ok: true });
  }
  await page.reload();
  await expect(homeMap(page)).toBeVisible();
  await openRoute(page, `#${path}`);
  await expect(page.locator(readySelector)).toBeVisible();
}

const BAND_MIN_TARGET: Readonly<Record<VisualBand, number>> = {
  'band-3-5': 72,
  'band-6-8': 56,
  'band-9-12': 44,
};

async function checkScreenControls(page: Page, minSize: number, stageSelector: string) {
  return page.evaluate(
    ({ min, stageSel }) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const stage = document.querySelector<HTMLElement>(stageSel);
      const stageRect = stage?.getBoundingClientRect() ?? null;
      const buttons = [
        ...document.querySelectorAll<HTMLButtonElement>(
          '.wk-screen-bar button, .wk-book-actions button, .wk-book-strip button, .wk-sticker-actions button',
        ),
      ].filter((el) => {
        const s = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
      });
      const clipped: string[] = [];
      const tooSmall: string[] = [];
      const overlaps: string[] = [];
      const topBoxes = [];
      for (const el of buttons) {
        const r = el.getBoundingClientRect();
        const name = el.getAttribute('aria-label') ?? el.textContent ?? '';
        if (r.left < -0.5 || r.right > vw + 0.5 || r.top < -0.5 || r.bottom > vh + 0.5) {
          clipped.push(
            `${name} (${r.left.toFixed(0)},${r.top.toFixed(0)}..${r.right.toFixed(0)},${r.bottom.toFixed(0)})`,
          );
        }
        if (r.width < min - 0.5 || r.height < min - 0.5) {
          tooSmall.push(`${name} (${r.width.toFixed(0)}x${r.height.toFixed(0)} < ${min})`);
        }
        if (el.closest('.wk-screen-bar') !== null) topBoxes.push({ name, r });
      }
      for (let i = 0; i < topBoxes.length; i++) {
        for (let j = i + 1; j < topBoxes.length; j++) {
          const a = topBoxes[i];
          const b = topBoxes[j];
          if (a === undefined || b === undefined) continue;
          if (
            a.r.left < b.r.right - 0.5 &&
            a.r.right > b.r.left + 0.5 &&
            a.r.top < b.r.bottom - 0.5 &&
            a.r.bottom > b.r.top + 0.5
          ) {
            overlaps.push(`${a.name} x ${b.name}`);
          }
        }
      }
      return { stageWidth: stageRect?.width ?? 0, vw, clipped, tooSmall, overlaps };
    },
    { min: minSize, stageSel: stageSelector },
  );
}

for (const viewport of [
  { name: 'desktop 1280x800', width: 1280, height: 800 },
  { name: 'iPad 1024x768', width: 1024, height: 768 },
  { name: 'landscape phone 844x390', width: 844, height: 390 },
  { name: 'compact phone 667x375', width: 667, height: 375 },
] as const) {
  for (const band of ['band-3-5', 'band-6-8', 'band-9-12'] as const) {
    test(`Make a book fits cleanly at ${viewport.name}, ${band}`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await openWorkAs(page, PAINT_BOOK_PATH, '.wk-book-screen[data-ready="true"]', band);
      const layout = await checkScreenControls(page, BAND_MIN_TARGET[band], '.wk-book-sheet');
      expect(layout.clipped, 'clipped buttons').toEqual([]);
      expect(layout.tooSmall, 'undersized buttons').toEqual([]);
      expect(layout.overlaps, 'overlapping top-bar buttons').toEqual([]);
      if (viewport.height <= 450) {
        expect(layout.stageWidth, 'book sheet >= half viewport width on phone').toBeGreaterThanOrEqual(
          viewport.width / 2 - 0.5,
        );
      }
    });

    test(`Sticker scenes fits cleanly at ${viewport.name}, ${band}`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await openWorkAs(page, PAINT_STICKERS_PATH, '.wk-sticker-screen[data-ready="true"]', band);
      const layout = await checkScreenControls(page, BAND_MIN_TARGET[band], '.wk-sticker-stage');
      expect(layout.clipped, 'clipped buttons').toEqual([]);
      expect(layout.tooSmall, 'undersized buttons').toEqual([]);
      expect(layout.overlaps, 'overlapping top-bar buttons').toEqual([]);
      if (viewport.height <= 450) {
        expect(layout.stageWidth, 'sticker stage >= half viewport width on phone').toBeGreaterThanOrEqual(
          viewport.width / 2 - 0.5,
        );
      }
    });
  }
}

test('Make a book keeps ages 3-5 picture-only, saves on leaving, handles failed saves, and gates print', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openWorkAs(page, PAINT_BOOK_PATH, '.wk-book-screen[data-ready="true"]', 'band-3-5');
  await expect(page.locator('input, textarea')).toHaveCount(0);

  // Older band: cover title + author, page text, full-page toggle, save on leaving, reopen.
  await openWorkAs(page, PAINT_BOOK_PATH, '.wk-book-screen[data-ready="true"]', 'band-9-12');
  await page.getByPlaceholder(bookStrings.bookTitlePlaceholder.text).fill('My Pond Book');
  await page.getByPlaceholder(bookStrings.authorPlaceholder.text).fill('Sam');
  await page.getByRole('button', { name: bookStrings.nextPage.text }).click();
  await page.getByPlaceholder(bookStrings.pageWordsPlaceholder.text).fill('A green frog jumped in.');
  await page.getByRole('button', { name: bookStrings.fullTextToggle.text }).click();
  await expect(page.locator('.wk-book-sheet[data-full-text="true"]')).toBeVisible();

  // Print asks for the parent gate before printing.
  await page.getByRole('button', { name: bookStrings.printBook.text }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');

  // Leave to paint studio — autosave flushes so the book stays in My books.
  await page.evaluate((path) => {
    location.hash = `#${path}`;
  }, PAINT_STUDIO_PATH);
  await expect(page.locator('.wk-paint-screen')).toBeVisible();
  await openRoute(page, `#${PAINT_BOOK_PATH}`);
  await page.getByRole('button', { name: bookStrings.library.text }).click();
  await expect(page.locator('.wk-paint-card[data-work-kind="book"]')).toHaveCount(1);
  await page.getByRole('button', { name: `${bookStrings.openBook.text} 1` }).click();
  await expect(page.getByPlaceholder(bookStrings.bookTitlePlaceholder.text)).toHaveValue('My Pond Book');

  // Copy, trash, and restore work in the book library.
  await page.getByRole('button', { name: bookStrings.library.text }).click();
  await page.getByRole('button', { name: bookStrings.copyBook.text }).click();
  await expect(page.locator('.wk-paint-card[data-work-kind="book"]')).toHaveCount(2);
  await page.getByRole('button', { name: bookStrings.deleteBook.text }).first().click();
  await expect(page.locator('.wk-paint-card[data-work-kind="book"]')).toHaveCount(1);
  await page.getByRole('button', { name: bookStrings.bringBack.text }).click();
  await expect(page.locator('.wk-paint-card[data-work-kind="book"]')).toHaveCount(2);
  await page.getByRole('button', { name: 'Close' }).click();

  // Failed save shows a calm notice and keeps the child's text on screen.
  await page.evaluate(() => {
    const hook: unknown = Reflect.get(window, 'wkcTest');
    if (typeof hook !== 'object' || hook === null) throw new Error('missing wkcTest');
    const bridge: unknown = Reflect.get(hook, 'bridge');
    if (typeof bridge !== 'object' || bridge === null) throw new Error('missing bridge');
    const works: unknown = Reflect.get(bridge, 'works');
    if (typeof works !== 'object' || works === null) throw new Error('missing works');
    Reflect.set(works, 'save', async () => {
      throw new Error('disk full');
    });
  });
  await page.getByPlaceholder(bookStrings.bookTitlePlaceholder.text).fill('Unsaved Title');
  await page.waitForTimeout(1800);
  await expect(page.locator('.wk-book-notice')).toBeVisible();
  await expect(page.getByPlaceholder(bookStrings.bookTitlePlaceholder.text)).toHaveValue('Unsaved Title');
});

test('Sticker scenes supports click-to-move, arrangement controls, failed save safety, and Paint it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  // Youngest band sees only Take away (no copy/turn/size/front).
  await openWorkAs(page, PAINT_STICKERS_PATH, '.wk-sticker-screen[data-ready="true"]', 'band-3-5');
  await expect(page.getByRole('button', { name: stickerStrings.copySticker.text })).toHaveCount(0);
  await expect(page.getByRole('button', { name: stickerStrings.bringToFront.text })).toHaveCount(0);

  // Older band adds a sticker, moves it via click-to-pick-up and click-to-place, copies/turns, and sends to studio.
  await openWorkAs(page, PAINT_STICKERS_PATH, '.wk-sticker-screen[data-ready="true"]', 'band-6-8');
  await page.getByRole('button', { name: stickerStrings.stickers.text }).click();
  await page.getByRole('button', { name: 'fox', exact: true }).click();
  const fox = page.locator('.wk-sticker-item').first();
  await expect(fox).toBeVisible();

  // Adding a second and third sticker proves the sticker tray stays above selected stickers.
  await page.getByRole('button', { name: stickerStrings.stickers.text }).click();
  await page.getByRole('button', { name: 'duck', exact: true }).click();
  await page.getByRole('button', { name: stickerStrings.stickers.text }).click();
  await page.getByRole('button', { name: 'frog', exact: true }).click();
  await expect(page.locator('.wk-sticker-item')).toHaveCount(3);
  await page.getByRole('button', { name: stickerStrings.removeSticker.text }).click();
  await expect(page.locator('.wk-sticker-item')).toHaveCount(2);
  await page.locator('.wk-sticker-item').last().click();
  await page.getByRole('button', { name: stickerStrings.removeSticker.text }).click();
  await expect(page.locator('.wk-sticker-item')).toHaveCount(1);

  const before = await fox.boundingBox();
  expect(before).not.toBeNull();
  // Click to pick up, move pointer, click to place (useCarry free mode).
  await fox.click();
  await page.mouse.move((before?.x ?? 200) + 120, (before?.y ?? 200) + 60);
  await page.mouse.click((before?.x ?? 200) + 120, (before?.y ?? 200) + 60);
  const after = await fox.boundingBox();
  expect(Math.hypot((after?.x ?? 0) - (before?.x ?? 0), (after?.y ?? 0) - (before?.y ?? 0))).toBeGreaterThan(20);

  await page.getByRole('button', { name: stickerStrings.copySticker.text }).click();
  await expect(page.locator('.wk-sticker-item')).toHaveCount(2);
  await page.getByRole('button', { name: stickerStrings.turnSticker.text }).click();
  await page.getByRole('button', { name: stickerStrings.bringToFront.text }).click();

  // Save on leaving, reopen, copy/trash/restore in library.
  await page.evaluate((path) => {
    location.hash = `#${path}`;
  }, PAINT_STUDIO_PATH);
  await expect(page.locator('.wk-paint-screen')).toBeVisible();
  await openRoute(page, `#${PAINT_STICKERS_PATH}`);
  await page.getByRole('button', { name: stickerStrings.library.text }).click();
  await expect(page.locator('.wk-paint-card[data-work-kind="sticker-scene"]')).toHaveCount(1);
  await page.getByRole('button', { name: stickerStrings.copyScene.text }).click();
  await expect(page.locator('.wk-paint-card[data-work-kind="sticker-scene"]')).toHaveCount(2);
  await page.getByRole('button', { name: stickerStrings.deleteScene.text }).first().click();
  await expect(page.locator('.wk-paint-card[data-work-kind="sticker-scene"]')).toHaveCount(1);
  await page.getByRole('button', { name: stickerStrings.bringBack.text }).click();
  await expect(page.locator('.wk-paint-card[data-work-kind="sticker-scene"]')).toHaveCount(2);
  await page.getByRole('button', { name: `${stickerStrings.openScene.text} 1` }).click();
  await expect(page.locator('.wk-sticker-item')).toHaveCount(2);

  // Paint it sends the flattened scene to the paint studio.
  await page.getByRole('button', { name: stickerStrings.paintIt.text }).click();
  await expect(page.locator('.wk-paint-screen canvas').first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => location.hash)).toContain(`#${PAINT_STUDIO_PATH}`);

  // Failed save shows a calm notice and preserves the sticker on screen.
  await openWorkAs(page, PAINT_STICKERS_PATH, '.wk-sticker-screen[data-ready="true"]', 'band-6-8');
  await page.evaluate(() => {
    const hook: unknown = Reflect.get(window, 'wkcTest');
    if (typeof hook !== 'object' || hook === null) throw new Error('missing wkcTest');
    const bridge: unknown = Reflect.get(hook, 'bridge');
    if (typeof bridge !== 'object' || bridge === null) throw new Error('missing bridge');
    const works: unknown = Reflect.get(bridge, 'works');
    if (typeof works !== 'object' || works === null) throw new Error('missing works');
    Reflect.set(works, 'save', async () => {
      throw new Error('disk full');
    });
  });
  await page.getByRole('button', { name: stickerStrings.stickers.text }).click();
  await page.getByRole('button', { name: 'fox', exact: true }).click();
  await expect(page.locator('.wk-sticker-item')).toHaveCount(1);
  await page.waitForTimeout(1800);
  await expect(page.locator('.wk-sticker-notice')).toBeVisible();
  await expect(page.locator('.wk-sticker-item')).toHaveCount(1);
});

for (const viewport of [
  { name: '1024x768', width: 1024, height: 768 },
  { name: '667x375', width: 667, height: 375 },
] as const) {
  test(`empty pickers lead to Paint studio without losing work, empty book slots invite pressing, and band-3-5 scene shows a start button at ${viewport.name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });

    // 1 + 2: Empty book cover invites pressing, empty picker leads to Paint studio, and book saves before leaving.
    await openWorkAs(page, PAINT_BOOK_PATH, '.wk-book-screen[data-ready="true"]', 'band-6-8');
    const coverPick = page.locator('.wk-book-cover-art .wk-book-pick-empty');
    await expect(coverPick).toBeVisible();
    const coverBox = await coverPick.boundingBox();
    expect(coverBox?.width ?? 0).toBeGreaterThanOrEqual(56);
    expect(coverBox?.height ?? 0).toBeGreaterThanOrEqual(56);

    await page.getByPlaceholder(bookStrings.bookTitlePlaceholder.text).fill('My Saved Trip');
    await coverPick.click();
    const bookGoPaint = page.locator('.wk-paint-panel').getByRole('button', { name: paintStrings.title.text });
    await expect(bookGoPaint).toBeVisible();
    await bookGoPaint.click();
    await expect(page.locator('.wk-paint-screen canvas').first()).toBeVisible();

    await openRoute(page, `#${PAINT_BOOK_PATH}`);
    await page.getByRole('button', { name: bookStrings.library.text }).click();
    await expect(page.locator('.wk-paint-card[data-work-kind="book"]')).toHaveCount(1);
    await page.getByRole('button', { name: `${bookStrings.openBook.text} 1` }).click();
    await expect(page.getByPlaceholder(bookStrings.bookTitlePlaceholder.text)).toHaveValue('My Saved Trip');

    // 2 (band-3-5): empty page shows pressable add-painting button.
    await openWorkAs(page, PAINT_BOOK_PATH, '.wk-book-screen[data-ready="true"]', 'band-3-5');
    await expect(page.locator('.wk-book-picture-slot .wk-book-pick-empty')).toBeVisible();

    // 3: band-3-5 empty Sticker scene shows a clear center button that does not overlap Exit or Replay.
    await openWorkAs(page, PAINT_STICKERS_PATH, '.wk-sticker-screen[data-ready="true"]', 'band-3-5');
    const startBtn = page.locator('.wk-sticker-start-btn');
    await expect(startBtn).toBeVisible();
    const overlapsTop = await page.evaluate(() => {
      const start = document.querySelector('.wk-sticker-start-btn')?.getBoundingClientRect();
      if (start === undefined) return ['missing start'];
      const topButtons = [...document.querySelectorAll('.wk-screen-bar button')];
      return topButtons
        .filter((b) => {
          const r = b.getBoundingClientRect();
          return (
            start.left < r.right - 0.5 &&
            start.right > r.left + 0.5 &&
            start.top < r.bottom - 0.5 &&
            start.bottom > r.top + 0.5
          );
        })
        .map((b) => b.getAttribute('aria-label') ?? '');
    });
    expect(overlapsTop).toEqual([]);
    await startBtn.click();
    await page.getByRole('button', { name: 'fox', exact: true }).click();
    await expect(page.locator('.wk-sticker-start-btn')).toHaveCount(0);
    await expect(page.locator('.wk-sticker-item')).toHaveCount(1);

    // 1 (Sticker scenes): empty gallery in Background picker leads to Paint studio and saves the scene first.
    await page.getByRole('button', { name: stickerStrings.backgrounds.text }).click();
    const sceneGoPaint = page.locator('.wk-paint-panel').getByRole('button', { name: paintStrings.title.text });
    await expect(sceneGoPaint).toBeVisible();
    await sceneGoPaint.click();
    await expect(page.locator('.wk-paint-screen canvas').first()).toBeVisible();

    await openRoute(page, `#${PAINT_STICKERS_PATH}`);
    await page.getByRole('button', { name: stickerStrings.library.text }).click();
    await expect(page.locator('.wk-paint-card[data-work-kind="sticker-scene"]')).toHaveCount(1);
    await page.getByRole('button', { name: `${stickerStrings.openScene.text} 1` }).click();
    await expect(page.locator('.wk-sticker-item')).toHaveCount(1);
  });
}

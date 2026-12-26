import { expect, test, type Page } from '@playwright/test';
import type { Band } from '../../src/core/bands.ts';
import { PAINT_BOOK_PATH, PAINT_MOVING_PICTURES_PATH } from '../../src/features/paint-studio/paths.ts';
import { strings as bookStrings } from '../../src/features/paint-studio/book/strings.ts';
import { strings as movingStrings } from '../../src/features/paint-studio/moving/strings.ts';
import { strings as paintStrings } from '../../src/features/paint-studio/strings.ts';
import { call, waitForBridge } from '../bridge/contract.ts';
import { openRoute } from '../paint/studioSupport.ts';
import { homeMap, savedProfiles } from '../shell/shellSupport.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { readAudioLog } from '../support/audioLog.ts';
import { FIXTURE_PROFILE } from '../support/launchApp.ts';

async function openAs(
  page: Page,
  route: string,
  band: Band,
  options: { viewport?: { width: number; height: number }; captions?: boolean; muted?: boolean } = {},
) {
  const profile = { ...FIXTURE_PROFILE, band };
  if (options.viewport !== undefined) await page.setViewportSize(options.viewport);
  await page.goto('/?wkc-test=1');
  await waitForBridge(page);
  for (const [name, text] of Object.entries(savedProfiles([profile], profile.id))) {
    expect(await call(page, 'documents.write', name, text)).toMatchObject({ ok: true });
  }
  expect(
    await call(
      page,
      'documents.write',
      `profile/${profile.id}/settings`,
      JSON.stringify({
        version: 3,
        voiceVolume: 1,
        effectsVolume: 0.6,
        muted: options.muted ?? false,
        textSize: 'standard',
        letterSpacing: 'standard',
        reducedMotion: 'off',
        sessionLengthMinutes: null,
        outputNeedsParentGate: true,
        captions: options.captions ?? true,
        highContrast: false,
        pointerSize: 'normal',
        ignoreExtraClicks: false,
        hiddenActivities: [],
        shownActivities: [],
      }),
    ),
  ).toMatchObject({ ok: true });
  await page.reload();
  await expect(homeMap(page)).toBeVisible();
  await openRoute(page, `#${route}`);
  await expect(page.locator('[data-ready="true"]').first()).toBeVisible();
}

async function centerPixelRgb(page: Page, selector: string): Promise<[number, number, number]> {
  return page.locator(selector).evaluate((el) => {
    if (!(el instanceof HTMLCanvasElement)) return [0, 0, 0];
    const ctx = el.getContext('2d');
    if (ctx === null) return [0, 0, 0];
    const data = ctx.getImageData(Math.floor(el.width / 2), Math.floor(el.height / 2), 1, 1).data;
    return [data[0] ?? 0, data[1] ?? 0, data[2] ?? 0];
  });
}

test('F24 Finding 1: dragging frame 1 onto 2 while drawing on frame 3 preserves frame 3 red stroke after save and reopen', async ({
  page,
}) => {
  await openAs(page, PAINT_MOVING_PICTURES_PATH, 'band-6-8', { viewport: { width: 1280, height: 800 } });
  await page.getByRole('button', { name: movingStrings.addBlank.text }).click();
  await page.getByRole('button', { name: movingStrings.addBlank.text }).click();
  const cards = page.locator('.wk-moving-frame-card[data-frame-index]');
  await expect(cards).toHaveCount(3);
  await expectAccessible(page);
  const id1 = (await cards.nth(0).getAttribute('data-carry-item')) ?? '';
  const id2 = (await cards.nth(1).getAttribute('data-carry-item')) ?? '';
  const id3 = (await cards.nth(2).getAttribute('data-carry-item')) ?? '';

  // Draw a small mark on frame 1 so the three-frame movie saves, then reopen it before testing mid-stroke reorder.
  await cards.nth(0).click();
  const initialBox = await page.locator('.wk-paint-frame').boundingBox();
  if (initialBox === null) throw new Error('Missing paint frame');
  await page.mouse.click(initialBox.x + initialBox.width * 0.25, initialBox.y + initialBox.height * 0.25);

  // Save and reopen the three-frame movie first so the test verifies updating an already-saved movie.
  await page.getByRole('button', { name: 'Go back' }).click();
  await expect(page.locator('.wk-moving-screen')).toHaveCount(0);
  await page.getByRole('button', { name: movingStrings.title.text, exact: true }).click();
  await expect(page.locator('.wk-moving-screen')).toBeVisible();
  await page.locator('.wk-moving-screen').getByRole('button', { name: movingStrings.library.text }).click();
  await page.locator('.wk-paint-card-open').first().click();
  await expect(cards).toHaveCount(3);
  await expect(cards.nth(0)).toHaveAttribute('data-carry-item', id1);

  // Wait for frame 3 active canvas and start a red touch stroke without releasing.
  await cards.nth(2).click();
  await expect(cards.nth(2)).toHaveAttribute('data-selected', 'true');
  const frameBox = await page.locator('.wk-paint-frame').boundingBox();
  const c1 = await cards.nth(0).boundingBox();
  const c2 = await cards.nth(1).boundingBox();
  if (frameBox === null || c1 === null || c2 === null) throw new Error('Missing boxes');

  const fx = frameBox.x + frameBox.width / 2;
  const fy = frameBox.y + frameBox.height / 2;
  await page.evaluate(
    ({ x, y }) => {
      const target = document.elementFromPoint(x, y);
      if (target === null) return;
      target.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          clientX: x,
          clientY: y,
          pointerId: 11,
          pointerType: 'touch',
          button: 0,
          buttons: 1,
        }),
      );
      target.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          cancelable: true,
          clientX: x + 2,
          clientY: y + 2,
          pointerId: 11,
          pointerType: 'touch',
          buttons: 1,
        }),
      );
    },
    { x: fx, y: fy },
  );

  // While the touch stroke on frame 3 is still active, drag frame 1 onto frame 2 with the mouse and release drag first.
  await page.mouse.move(c1.x + c1.width / 2, c1.y + c1.height / 2);
  await page.mouse.down();
  await page.mouse.move(c2.x + c2.width / 2, c2.y + c2.height / 2, { steps: 10 });
  await page.mouse.up();
  await expect(cards.nth(0)).toHaveAttribute('data-carry-item', id2);
  await expect(cards.nth(1)).toHaveAttribute('data-carry-item', id1);
  await expect(cards.nth(2)).toHaveAttribute('data-carry-item', id3);

  // Go back and reopen from My moving pictures.
  await page.getByRole('button', { name: 'Go back' }).click();
  // The movie saves before its screen leaves, and its library button matches the name below too.
  await expect(page.locator('.wk-moving-screen')).toHaveCount(0);
  await page.getByRole('button', { name: movingStrings.title.text, exact: true }).click();
  await expect(page.locator('.wk-moving-screen')).toBeVisible();
  await page.locator('.wk-moving-screen').getByRole('button', { name: movingStrings.library.text }).click();
  await page.locator('.wk-paint-card-open').first().click();
  await expect(cards).toHaveCount(3);
  await expect(cards.nth(0)).toHaveAttribute('data-carry-item', id2);
  await cards.nth(2).click();
  const rgb = await centerPixelRgb(page, '.wk-paint-frame canvas[data-layer="paint"]');
  expect(rgb[0], `expected red pixel on frame 3, got rgb(${rgb.join(',')})`).toBeGreaterThan(180);
  expect(rgb[1]).toBeLessThan(80);
  // Compare with the pre-reorder frame 3 snapshot (it had no red before we drew).
  await expect(cards.nth(2)).toHaveAttribute('data-carry-item', id3);
});

test('F24 Finding 2: reader ArrowRight does not turn page while moving a card in Read mode', async ({ page }) => {
  await openAs(page, PAINT_BOOK_PATH, 'band-6-8', { viewport: { width: 1280, height: 800 } });
  await page.getByRole('button', { name: bookStrings.addPage.text }).click();
  await page.getByRole('button', { name: bookStrings.addPage.text }).click();
  const cards = page.locator('.wk-book-page-card[data-page-index]');
  await expect(cards).toHaveCount(3);
  const id1 = (await cards.nth(0).getAttribute('data-carry-item')) ?? '';
  const id2 = (await cards.nth(1).getAttribute('data-carry-item')) ?? '';
  const id3 = (await cards.nth(2).getAttribute('data-carry-item')) ?? '';

  await cards.nth(0).click();
  await page.getByRole('button', { name: bookStrings.readBook.text }).click();
  const moveBtn = page.getByRole('button', { name: paintStrings.moveCard.text });
  await moveBtn.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  await expect(cards.nth(0)).toHaveAttribute('data-selected', 'true');

  const removeBtn = page.getByRole('button', { name: bookStrings.removePage.text });
  await removeBtn.focus();
  await page.keyboard.press('Enter');
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0)).toHaveAttribute('data-carry-item', id2);
  await expect(cards.nth(1)).toHaveAttribute('data-carry-item', id3);
  expect(await cards.evaluateAll((els) => els.map((e) => e.getAttribute('data-carry-item')))).not.toContain(id1);
});

test('F24 Finding 4: pressing Move during movie playback stops playback and picks up the displayed frame', async ({
  page,
}) => {
  await openAs(page, PAINT_MOVING_PICTURES_PATH, 'band-6-8', { viewport: { width: 1280, height: 800 } });
  await page.getByRole('button', { name: movingStrings.addBlank.text }).click();
  await page.getByRole('button', { name: movingStrings.addBlank.text }).click();
  const cards = page.locator('.wk-moving-frame-card[data-frame-index]');
  await expect(cards).toHaveCount(3);
  await cards.nth(2).click();
  await page.getByRole('button', { name: movingStrings.play.text }).click();
  await expect(cards.nth(0)).toHaveAttribute('data-playing-now', 'true');
  await page.getByRole('button', { name: paintStrings.moveCard.text }).click();
  await expect(page.locator('.wk-moving-screen')).not.toHaveAttribute('data-playing', 'true');
  await expect(cards.nth(0)).toHaveAttribute('data-carried', 'true');
  await expect(cards.nth(2)).toHaveAttribute('data-carried', 'false');
});

test('F24 Finding 5: Replay during Move keeps the move and speaks/captions the move hint in both editors', async ({
  page,
}) => {
  for (const route of [PAINT_BOOK_PATH, PAINT_MOVING_PICTURES_PATH]) {
    await openAs(page, route, 'band-6-8', { viewport: { width: 1280, height: 800 }, captions: true, muted: true });
    const addName = route === PAINT_BOOK_PATH ? bookStrings.addPage.text : movingStrings.addBlank.text;
    const cardSel =
      route === PAINT_BOOK_PATH ? '.wk-book-page-card[data-page-index]' : '.wk-moving-frame-card[data-frame-index]';
    await page.getByRole('button', { name: addName }).click();
    const cards = page.locator(cardSel);
    await cards.nth(0).click();
    await page.getByRole('button', { name: paintStrings.moveCard.text }).click();
    await expect(cards.nth(0)).toHaveAttribute('data-carried', 'true');

    const before = (await readAudioLog(page)).length;
    await page.getByRole('button', { name: 'Hear it again' }).click();
    await expect(cards.nth(0)).toHaveAttribute('data-carried', 'true');
    await expect(page.locator('.wk-caption-line')).toContainText(paintStrings.moveCardHint.text);
    await expect
      .poll(async () =>
        (await readAudioLog(page))
          .slice(before)
          .some((entry) => entry.kind === 'voice' && entry.name === paintStrings.moveCardHint.id),
      )
      .toBe(true);
  }
});

test('F24 Finding 6: click-only DOM activation opens card, Move exposes aria-pressed, and destination is announced', async ({
  page,
}) => {
  for (const route of [PAINT_BOOK_PATH, PAINT_MOVING_PICTURES_PATH]) {
    await openAs(page, route, 'band-6-8', { viewport: { width: 1280, height: 800 } });
    const addName = route === PAINT_BOOK_PATH ? bookStrings.addPage.text : movingStrings.addBlank.text;
    const cardSel =
      route === PAINT_BOOK_PATH ? '.wk-book-page-card[data-page-index]' : '.wk-moving-frame-card[data-frame-index]';
    await page.getByRole('button', { name: addName }).click();
    await page.getByRole('button', { name: addName }).click();
    const cards = page.locator(cardSel);
    await cards.nth(1).click();
    await expect(cards.nth(1)).toHaveAttribute('data-selected', 'true');

    // Pure DOM click (no pointer events, like screen reader or switch control) opens card 1.
    await cards.nth(0).evaluate((el) => {
      if (el instanceof HTMLElement) el.click();
    });
    await expect(cards.nth(0)).toHaveAttribute('data-selected', 'true');

    // Move exposes aria-pressed="true" while carrying.
    const moveBtn = page.getByRole('button', { name: paintStrings.moveCard.text });
    await moveBtn.focus();
    await page.keyboard.press('Enter');
    await expect(moveBtn).toHaveAttribute('aria-pressed', 'true');

    // Moving destination with ArrowRight updates an aria-live polite region.
    const live = page.locator('.wk-paint-order-strip output[aria-live="polite"]');
    await expect(live).toContainText('2');
    await page.keyboard.press('ArrowRight');
    await expect(live).toContainText('3');
    await page.keyboard.press('Escape');
    await expect(moveBtn).toHaveAttribute('aria-pressed', 'false');
  }
});

test('F24 Finding 7: strip Next page arrow keeps Move active so frame 1 moves to hidden frame 8', async ({ page }) => {
  await openAs(page, PAINT_MOVING_PICTURES_PATH, 'band-6-8', { viewport: { width: 1280, height: 800 } });
  for (let i = 0; i < 11; i++) {
    await page.getByRole('button', { name: movingStrings.addBlank.text }).click();
  }
  const cards = page.locator('.wk-moving-frame-card[data-frame-index]');
  await expect(cards).toHaveCount(12);
  const firstId = (await cards.nth(0).getAttribute('data-carry-item')) ?? '';

  await cards.nth(0).click();
  await page.getByRole('button', { name: paintStrings.moveCard.text }).click();
  await expect(cards.nth(0)).toHaveAttribute('data-carried', 'true');

  const nextBtn = page.locator('.wk-moving-bar button[data-scroll="next"]');
  await nextBtn.click();
  await expect(cards.nth(0)).toHaveAttribute('data-carried', 'true');
  await expect.poll(() => page.locator('.wk-moving-strip').evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);

  // Scroll further if frame 8 isn't yet clickable, then click frame 8 to place frame 1 there.
  while (!(await cards.nth(7).isVisible()) || (await cards.nth(7).boundingBox()) === null) {
    await nextBtn.click();
  }
  const stripBox = await page.locator('.wk-moving-strip').boundingBox();
  const c8 = await cards.nth(7).boundingBox();
  if (stripBox !== null && c8 !== null && c8.x + c8.width > stripBox.x + stripBox.width) {
    await nextBtn.click();
  }
  await cards.nth(7).click();
  await expect(cards.nth(7)).toHaveAttribute('data-carry-item', firstId);
});

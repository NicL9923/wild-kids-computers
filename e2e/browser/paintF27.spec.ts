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
  options: {
    textSize?: 'standard' | 'large' | 'larger';
    captions?: boolean;
    reducedMotion?: 'on' | 'off';
  } = {},
) {
  const profile = { ...FIXTURE_PROFILE, band };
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
        muted: false,
        textSize: options.textSize ?? 'standard',
        letterSpacing: 'standard',
        reducedMotion: options.reducedMotion ?? 'off',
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

async function savedWorkOrder(page: Page, kind: 'book' | 'movie'): Promise<string[]> {
  const listed = await call(page, 'works.list', FIXTURE_PROFILE.id, kind, 'saved');
  if (!listed.ok || typeof listed.value !== 'object' || listed.value === null || !('items' in listed.value)) {
    throw new Error(`Could not list saved ${kind}`);
  }
  const items = listed.value.items;
  if (!Array.isArray(items) || items.length === 0) throw new Error(`No saved ${kind} found`);
  const first: unknown = items[0];
  if (typeof first !== 'object' || first === null || !('id' in first) || typeof first.id !== 'string') {
    throw new Error(`Invalid saved ${kind} summary`);
  }
  const read = await call(page, 'works.readData', FIXTURE_PROFILE.id, kind, first.id);
  if (!read.ok || typeof read.value !== 'string') {
    throw new Error(`Could not read saved ${kind}`);
  }
  const parsed: unknown = JSON.parse(read.value);
  if (typeof parsed !== 'object' || parsed === null) throw new Error(`Invalid saved ${kind} JSON`);
  if (kind === 'book') {
    if (!('pages' in parsed) || !Array.isArray(parsed.pages)) return [];
    return parsed.pages.flatMap((entry: unknown) =>
      typeof entry === 'object' && entry !== null && 'id' in entry && typeof entry.id === 'string' ? [entry.id] : [],
    );
  }
  if (!('frames' in parsed) || !Array.isArray(parsed.frames)) return [];
  return parsed.frames.filter((id: unknown): id is string => typeof id === 'string');
}

test.describe('F27 Finding 1: phone tap on card 8 after Move does not retarget to another card', () => {
  test.use({ viewport: { width: 667, height: 375 }, isMobile: true, hasTouch: true });

  for (const kind of ['book', 'movie'] as const) {
    test(`${kind}: tap 1, Move, Next until disabled, tap 8, Take away, Back saves exact order`, async ({ page }) => {
      const route = kind === 'book' ? PAINT_BOOK_PATH : PAINT_MOVING_PICTURES_PATH;
      const addLabel = kind === 'book' ? bookStrings.addPage.text : movingStrings.addBlank.text;
      const removeLabel = kind === 'book' ? bookStrings.removePage.text : movingStrings.removeFrame.text;
      const cardSel =
        kind === 'book' ? '.wk-book-page-card[data-page-index]' : '.wk-moving-frame-card[data-frame-index]';
      const screenSel = kind === 'book' ? '.wk-book-screen' : '.wk-moving-screen';
      const barSel = kind === 'book' ? '.wk-book-bar' : '.wk-moving-bar';

      await openAs(page, route, 'band-6-8', { textSize: 'larger', captions: true });
      for (let i = 0; i < 7; i++) {
        await page.getByRole('button', { name: addLabel }).tap();
      }
      const cards = page.locator(cardSel);
      await expect(cards).toHaveCount(8);
      const ids = await cards.evaluateAll((els) => els.map((el) => el.getAttribute('data-carry-item') ?? ''));
      const [id1, id2, id3, id4, id5, id6, id7, id8] = ids;

      // Add content to card 2 so the work still saves after card 1 is taken away.
      await cards.nth(1).tap();
      if (kind === 'book') {
        await page.locator('.wk-book-text-field input, .wk-book-text-field textarea').fill('Fox');
      } else {
        const box = await page.locator('.wk-paint-frame').boundingBox();
        if (box === null) throw new Error('Missing movie canvas');
        await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      }

      await cards.nth(0).tap();
      await page.getByRole('button', { name: paintStrings.moveCard.text }).tap();
      const nextBtn = page.locator(`${barSel} button[data-scroll="next"]`);
      while (await nextBtn.isEnabled()) {
        await nextBtn.tap();
      }
      await cards.nth(7).tap();
      // Card 1 moved to index 7 and MUST remain selected (never retargeted to card 5 or frame 2).
      await expect(cards.nth(7)).toHaveAttribute('data-carry-item', id1 ?? '');
      await expect(cards.nth(7)).toHaveAttribute('data-selected', 'true');
      await expect(cards).toHaveCount(8);

      await page.getByRole('button', { name: removeLabel }).tap();
      await expect(cards).toHaveCount(7);
      await expectAccessible(page, { except: ['meta-viewport'] });
      await page.getByRole('button', { name: 'Go back' }).tap();
      await expect(page.locator(screenSel)).toHaveCount(0);

      const saved = await savedWorkOrder(page, kind);
      expect(saved).toEqual([id2, id3, id4, id5, id6, id7, id8]);
    });
  }
});

test.describe('F27 Finding 2: click-only DOM activation after pointer clicks works for select and Move', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  for (const kind of ['book', 'movie'] as const) {
    test(`${kind}: mouse click 1, mouse click 2, click() 1 selects 1; click() Move then click() 3 moves 1 to 3`, async ({
      page,
    }) => {
      const route = kind === 'book' ? PAINT_BOOK_PATH : PAINT_MOVING_PICTURES_PATH;
      const addLabel = kind === 'book' ? bookStrings.addPage.text : movingStrings.addBlank.text;
      const cardSel =
        kind === 'book' ? '.wk-book-page-card[data-page-index]' : '.wk-moving-frame-card[data-frame-index]';

      await openAs(page, route, 'band-6-8');
      await page.getByRole('button', { name: addLabel }).click();
      await page.getByRole('button', { name: addLabel }).click();
      const cards = page.locator(cardSel);
      await expect(cards).toHaveCount(3);
      const ids = await cards.evaluateAll((els) => els.map((el) => el.getAttribute('data-carry-item') ?? ''));

      await cards.nth(0).click();
      await cards.nth(1).click();
      await expect(cards.nth(1)).toHaveAttribute('data-selected', 'true');

      // First pure DOM click after pointer clicks must immediately select card 1.
      await cards.nth(0).evaluate((el) => {
        if (el instanceof HTMLElement) el.click();
      });
      await expect(cards.nth(0)).toHaveAttribute('data-selected', 'true');

      // Pure DOM Move then pure DOM card 3 places card 1 at index 2.
      await page.getByRole('button', { name: paintStrings.moveCard.text }).evaluate((el) => {
        if (el instanceof HTMLElement) el.click();
      });
      await expect(cards.nth(0)).toHaveAttribute('data-carried', 'true');
      await cards.nth(2).evaluate((el) => {
        if (el instanceof HTMLElement) el.click();
      });
      await expect(cards.nth(0)).toHaveAttribute('data-carried', 'false');
      await expect(cards.nth(0)).toHaveAttribute('data-carry-item', ids[1] ?? '');
      await expect(cards.nth(1)).toHaveAttribute('data-carry-item', ids[2] ?? '');
      await expect(cards.nth(2)).toHaveAttribute('data-carry-item', ids[0] ?? '');
      await expectAccessible(page);
    });
  }
});

test('F27 Finding 3: Take away during playback (reduced motion) deletes the displayed frame, not hidden frame 3', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openAs(page, PAINT_MOVING_PICTURES_PATH, 'band-6-8', { reducedMotion: 'on' });
  await page.getByRole('button', { name: movingStrings.addBlank.text }).click();
  await page.getByRole('button', { name: movingStrings.addBlank.text }).click();
  const cards = page.locator('.wk-moving-frame-card[data-frame-index]');
  const [id1, id2, id3] = await cards.evaluateAll((els) => els.map((el) => el.getAttribute('data-carry-item') ?? ''));

  // Draw on frame 2 so the movie still has content and saves after frame 1 is taken away.
  await cards.nth(1).click();
  const box = await page.locator('.wk-paint-frame').boundingBox();
  if (box === null) throw new Error('Missing movie canvas');
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

  await cards.nth(2).click();
  await page.getByRole('button', { name: movingStrings.play.text }).click();
  await expect(cards.nth(0)).toHaveAttribute('data-playing-now', 'true');

  await page.getByRole('button', { name: movingStrings.removeFrame.text }).click();
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0)).toHaveAttribute('data-carry-item', id2 ?? '');
  await expect(cards.nth(1)).toHaveAttribute('data-carry-item', id3 ?? '');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Go back' }).click();
  await expect(page.locator('.wk-moving-screen')).toHaveCount(0);
  expect(await savedWorkOrder(page, 'movie')).toEqual([id2, id3]);
  expect(await savedWorkOrder(page, 'movie')).not.toContain(id1);
});

test.describe('F27 Finding 4: iPad split 375x820 shows both arrows and reaches frame 8', () => {
  test.use({ viewport: { width: 375, height: 820 }, isMobile: true, hasTouch: true });

  for (const band of ['band-6-8', 'band-9-12'] as const) {
    test(`Moving pictures (${band}): both arrows visible and frame 8 reachable`, async ({ page }) => {
      await openAs(page, PAINT_MOVING_PICTURES_PATH, band, { textSize: 'larger', captions: true });
      for (let i = 0; i < 7; i++) {
        await page.getByRole('button', { name: movingStrings.addBlank.text }).tap();
      }
      const backBtn = page.locator('.wk-moving-bar button[data-scroll="back"]');
      const nextBtn = page.locator('.wk-moving-bar button[data-scroll="next"]');
      await expect(backBtn).toBeVisible();
      await expect(nextBtn).toBeVisible();
      const cards = page.locator('.wk-moving-frame-card[data-frame-index]');
      while (await nextBtn.isEnabled()) {
        await nextBtn.tap();
      }
      const stripBox = await page.locator('.wk-moving-strip').boundingBox();
      const c8Box = await cards.nth(7).boundingBox();
      expect(stripBox).not.toBeNull();
      expect(c8Box).not.toBeNull();
      if (stripBox !== null && c8Box !== null) {
        expect(c8Box.x).toBeGreaterThanOrEqual(stripBox.x - 1);
        expect(c8Box.x + c8Box.width).toBeLessThanOrEqual(stripBox.x + stripBox.width + 2);
      }
      await expectAccessible(page, { except: ['meta-viewport'] });
    });
  }
});

test('F27 Finding 5: keyboard Move survives clicking Replay and Shift+Tab + Enter on Replay, restoring card focus', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const kind of ['book', 'movie'] as const) {
    const route = kind === 'book' ? PAINT_BOOK_PATH : PAINT_MOVING_PICTURES_PATH;
    const addLabel = kind === 'book' ? bookStrings.addPage.text : movingStrings.addBlank.text;
    const cardSel = kind === 'book' ? '.wk-book-page-card[data-page-index]' : '.wk-moving-frame-card[data-frame-index]';

    await openAs(page, route, 'band-6-8', { captions: true });
    await page.getByRole('button', { name: addLabel }).click();
    const cards = page.locator(cardSel);
    await cards.nth(0).click();

    // Enter on Move -> mouse click Replay -> stays carried, speaks move hint, restores card focus.
    const moveBtn = page.getByRole('button', { name: paintStrings.moveCard.text });
    await moveBtn.focus();
    await page.keyboard.press('Enter');
    await expect(cards.nth(0)).toHaveAttribute('data-carried', 'true');
    const replayBtn = page.getByRole('button', { name: 'Hear it again' });
    const beforeClick = (await readAudioLog(page)).length;
    await replayBtn.click();
    await expect(cards.nth(0)).toHaveAttribute('data-carried', 'true');
    await expect(cards.nth(0)).toBeFocused();
    await expect(page.locator('.wk-caption-line')).toContainText(paintStrings.moveCardHint.text);
    await expect
      .poll(async () =>
        (await readAudioLog(page))
          .slice(beforeClick)
          .some((e) => e.kind === 'voice' && e.name === paintStrings.moveCardHint.id),
      )
      .toBe(true);

    // Shift+Tab back past every control to Replay -> Enter -> stays carried, speaks move hint, restores card focus.
    for (let presses = 0; presses < 40; presses += 1) {
      await page.keyboard.press('Shift+Tab');
      if (await replayBtn.evaluate((element) => element === document.activeElement)) break;
    }
    await expect(replayBtn).toBeFocused();
    await expect(cards.nth(0)).toHaveAttribute('data-carried', 'true');
    const beforeKey = (await readAudioLog(page)).length;
    await page.keyboard.press('Enter');
    await expect(cards.nth(0)).toHaveAttribute('data-carried', 'true');
    await expect(cards.nth(0)).toBeFocused();
    await expect
      .poll(async () =>
        (await readAudioLog(page))
          .slice(beforeKey)
          .some((e) => e.kind === 'voice' && e.name === paintStrings.moveCardHint.id),
      )
      .toBe(true);
    await expectAccessible(page);
  }
});

test('F27 Finding 6: live announcement matches hovered pointer target and clears on Escape', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openAs(page, PAINT_BOOK_PATH, 'band-6-8');
  await page.getByRole('button', { name: bookStrings.addPage.text }).click();
  await page.getByRole('button', { name: bookStrings.addPage.text }).click();
  const cards = page.locator('.wk-book-page-card[data-page-index]');
  const live = page.locator('.wk-paint-order-strip output[aria-live="polite"]');

  await cards.nth(0).click();
  const moveBtn = page.getByRole('button', { name: paintStrings.moveCard.text });
  await moveBtn.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  await expect(live).toContainText('3');
  await page.keyboard.press('Escape');
  await expect(live).toHaveText('');

  // Mouse Move + hover card 2 must announce Page 2, NOT stale Page 3.
  await moveBtn.click();
  const c2 = await cards.nth(1).boundingBox();
  if (c2 === null) throw new Error('Missing card 2');
  await page.mouse.move(c2.x + c2.width / 2, c2.y + c2.height / 2);
  await expect(cards.nth(1)).toHaveAttribute('data-carry-over', 'true');
  await expect(live).toContainText('2');
  await expectAccessible(page);
});

test.describe('dragging a card to either end of a phone strip', () => {
  test.use({ viewport: { width: 667, height: 375 }, isMobile: true, hasTouch: true });

  for (const kind of ['book', 'movie'] as const) {
    test(`${kind}: the strip scrolls, and the card lands where it is let go`, async ({ page }) => {
      const route = kind === 'book' ? PAINT_BOOK_PATH : PAINT_MOVING_PICTURES_PATH;
      const addLabel = kind === 'book' ? bookStrings.addPage.text : movingStrings.addBlank.text;
      const cardSel =
        kind === 'book' ? '.wk-book-page-card[data-page-index]' : '.wk-moving-frame-card[data-frame-index]';
      const stripSel = kind === 'book' ? '.wk-book-strip' : '.wk-moving-strip';

      await openAs(page, route, 'band-6-8', { textSize: 'larger', captions: true });
      for (let i = 0; i < 7; i += 1) await page.getByRole('button', { name: addLabel }).click();
      const cards = page.locator(cardSel);
      await expect(cards).toHaveCount(8);
      const ids = await cards.evaluateAll((els) => els.map((el) => el.getAttribute('data-carry-item') ?? ''));
      const [first = '', ...rest] = ids;
      const last = rest.at(-1) ?? '';
      const strip = page.locator(stripSel);

      // The strip is a row or a column, as the screen has room.
      const column = await strip.evaluate((element) => getComputedStyle(element).flexDirection === 'column');
      const dragToEnd = async (from: number, edge: 'start' | 'end', target: string) => {
        await cards.nth(from).scrollIntoViewIfNeeded();
        const start = await cards.nth(from).boundingBox();
        const box = await strip.boundingBox();
        if (start === null || box === null) throw new Error('Missing the strip');
        const x = start.x + start.width / 2;
        const y = start.y + start.height / 2;
        const to = column
          ? { x, y: edge === 'end' ? box.y + box.height - 12 : box.y + 12 }
          : { x: edge === 'end' ? box.x + box.width - 12 : box.x + 12, y };
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(to.x, to.y, { steps: 8 });
        // The pointer stays still, and the strip brings the far card into view.
        const far = page.locator(`[data-carry-target="${target}"]`);
        await expect(far).toBeInViewport({ ratio: 0.95, timeout: 10_000 });
        // The carried card is still under the pointer.
        const card = await cards.nth(from).boundingBox();
        if (card === null) throw new Error('The card is gone');
        expect(Math.abs(card.x + card.width / 2 - to.x)).toBeLessThan(24);
        expect(Math.abs(card.y + card.height / 2 - to.y)).toBeLessThan(24);
        // It stays where it is while the finger does.
        await page.waitForTimeout(700);
        await expect(far).toBeInViewport({ ratio: 0.95 });
        const place = await far.boundingBox();
        if (place === null) throw new Error('The far card is gone');
        await page.mouse.move(place.x + place.width / 2, place.y + place.height / 2, { steps: 4 });
        await expect(far).toHaveAttribute('data-carry-over', 'true');
        await page.mouse.up();
      };
      const order = () => cards.evaluateAll((els) => els.map((el) => el.getAttribute('data-carry-item') ?? ''));

      await dragToEnd(0, 'end', last);
      await expect.poll(order).toEqual([...rest, first]);
      await dragToEnd(7, 'start', rest[0] ?? '');
      await expect.poll(order).toEqual(ids);
      await expectAccessible(page, { except: ['meta-viewport'] });
    });
  }
});

test('a tap by a second finger does not take a card from the drag that holds it', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openAs(page, PAINT_BOOK_PATH, 'band-6-8');
  for (let i = 0; i < 2; i += 1) await page.getByRole('button', { name: bookStrings.addPage.text }).click();
  const cards = page.locator('.wk-book-page-card[data-page-index]');
  await expect(cards).toHaveCount(3);
  const [one, two, three] = await cards.evaluateAll((els) => els.map((el) => el.getAttribute('data-carry-item') ?? ''));
  const from = await cards.nth(0).boundingBox();
  const to = await cards.nth(1).boundingBox();
  const other = await cards.nth(2).boundingBox();
  if (from === null || to === null || other === null) throw new Error('Missing a card');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 6 });
  const touch = await page.context().newCDPSession(page);
  const points = [{ x: other.x + other.width / 2, y: other.y + other.height / 2 }];
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(cards.nth(0)).toHaveAttribute('data-carried', 'true');
  await page.mouse.up();
  await expect
    .poll(() => cards.evaluateAll((els) => els.map((el) => el.getAttribute('data-carry-item') ?? '')))
    .toEqual([two, one, three]);
  await expectAccessible(page);
});

test('Next reaches the last picture after the window shrinks while a picture is picked up', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await openAs(page, PAINT_MOVING_PICTURES_PATH, 'band-6-8', { textSize: 'larger', captions: true });
  for (let i = 0; i < 7; i += 1) await page.getByRole('button', { name: movingStrings.addBlank.text }).click();
  const cards = page.locator('.wk-moving-frame-card[data-frame-index]');
  await cards.nth(0).click();
  await page.getByRole('button', { name: paintStrings.moveCard.text }).click();
  await page.setViewportSize({ width: 1024, height: 640 });
  const next = page.locator('.wk-moving-bar button[data-scroll="next"]');
  await expect(next).toBeVisible();
  for (let presses = 0; presses < 6 && (await next.isEnabled()); presses += 1) await next.click();
  await expect(cards.nth(7)).toBeInViewport({ ratio: 0.95 });
  const first = await cards.nth(0).getAttribute('data-carry-item');
  await cards.nth(7).click();
  await expect(cards.nth(7)).toHaveAttribute('data-carry-item', first ?? '');
  await expectAccessible(page);
});

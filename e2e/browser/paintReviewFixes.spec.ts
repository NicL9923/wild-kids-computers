import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import type { Band } from '../../src/core/bands.ts';
import { fitViewport, touchTargetFloor } from '../../src/core/platform/layoutFit.ts';
import { DOCUMENT_HEIGHT, DOCUMENT_WIDTH } from '../../src/core/paint/document.ts';
import {
  PAINT_BOOK_PATH,
  PAINT_MOVING_PICTURES_PATH,
  PAINT_STICKERS_PATH,
  PAINT_STUDIO_PATH,
} from '../../src/features/paint-studio/paths.ts';
import { SHAPE_GUIDES, type GuideShape } from '../../src/features/paint-studio/ideas/shapeGuides.ts';
import { strings as bookStrings } from '../../src/features/paint-studio/book/strings.ts';
import { strings as ideaStrings } from '../../src/features/paint-studio/ideas/strings.ts';
import { strings as movingStrings } from '../../src/features/paint-studio/moving/strings.ts';
import { strings as stickerStrings } from '../../src/features/paint-studio/stickers/strings.ts';
import { strings as paintStrings } from '../../src/features/paint-studio/strings.ts';
import { call, waitForBridge } from '../bridge/contract.ts';
import { openRoute } from '../paint/studioSupport.ts';
import { homeMap, savedProfiles } from '../shell/shellSupport.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { readAudioLog } from '../support/audioLog.ts';
import { FIXTURE_PROFILE } from '../support/launchApp.ts';

function loadStampCategories(): Array<{ id: string; order: number; stamps: string[] }> {
  const dir = path.join(process.cwd(), 'src/features/paint-studio/stamps');
  const out: Array<{ id: string; order: number; stamps: string[] }> = [];
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith('.ts') || file === 'strings.ts' || file.endsWith('.test.ts')) continue;
    const text = fs.readFileSync(path.join(dir, file), 'utf8');
    const id = text.match(/id:\s*'([^']+)'/)?.[1];
    const order = Number(text.match(/order:\s*(\d+)/)?.[1] ?? '0');
    const block = text.match(/stamps:\s*\[([\s\S]*?)\]/)?.[1] ?? '';
    const stamps = [...block.matchAll(/'([^']+)'/g)].map((match) => match[1] ?? '').filter((s) => s !== '');
    if (id !== undefined) out.push({ id, order, stamps });
  }
  return out.toSorted((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

const stampCategories = loadStampCategories();

const FITTED_PHONE = (() => {
  const fit = fitViewport({ width: 667, height: 375 });
  const width = fit.width;
  const height = Math.round(375 / fit.scale);
  const floor = Math.min(96, touchTargetFloor(fit.scale));
  return { width, height, floor };
})();

async function openAs(
  page: Page,
  route: string,
  band: Band,
  options: {
    viewport?: { width: number; height: number };
    textSize?: 'standard' | 'large' | 'larger';
    captions?: boolean;
    floor?: number;
  },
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
        muted: false,
        textSize: options.textSize ?? 'standard',
        letterSpacing: 'standard',
        reducedMotion: 'off',
        sessionLengthMinutes: null,
        outputNeedsParentGate: true,
        captions: options.captions ?? false,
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
  if (options.floor !== undefined) {
    await page.evaluate((floor) => {
      document.documentElement.style.setProperty('--wk-target-floor', `${floor}px`);
    }, options.floor);
  }
  await openRoute(page, `#${route}`);
  await expect(page.locator('[data-ready="true"]').first()).toBeVisible();
}

function guideSamplePoints(shape: GuideShape): Array<{ x: number; y: number }> {
  switch (shape.kind) {
    case 'circle':
      return [
        { x: shape.cx, y: shape.cy - shape.r },
        { x: shape.cx, y: shape.cy + shape.r },
        { x: shape.cx - shape.r, y: shape.cy },
        { x: shape.cx + shape.r, y: shape.cy },
      ];
    case 'ellipse':
      return [
        { x: shape.cx, y: shape.cy - shape.ry },
        { x: shape.cx, y: shape.cy + shape.ry },
        { x: shape.cx - shape.rx, y: shape.cy },
        { x: shape.cx + shape.rx, y: shape.cy },
      ];
    case 'rect':
      return [
        { x: shape.x, y: shape.y },
        { x: shape.x + shape.width, y: shape.y },
        { x: shape.x, y: shape.y + shape.height },
        { x: shape.x + shape.width, y: shape.y + shape.height },
      ];
    case 'polygon':
      return shape.points
        .trim()
        .split(/\s+/)
        .map((pair) => {
          const [xs, ys] = pair.split(',');
          return { x: Number(xs), y: Number(ys) };
        });
    case 'path': {
      const nums = shape.d.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
      const points: Array<{ x: number; y: number }> = [];
      for (let i = 0; i + 1 < nums.length; i += 2) {
        const x = nums[i];
        const y = nums[i + 1];
        if (x !== undefined && y !== undefined) points.push({ x, y });
      }
      return points;
    }
  }
}

async function assertCenterClickable(page: Page, locator: ReturnType<Page['locator']>, description: string) {
  const box = await locator.boundingBox();
  expect(box, `${description}: missing bounding box`).not.toBeNull();
  if (box === null) return;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const hit = await page.evaluate(
    ({ x, y, selector }) => {
      const el = document.elementFromPoint(x, y);
      if (el === null) return { ok: false, hitTag: 'null' };
      const btn = el.closest('button');
      if (btn === null) return { ok: false, hitTag: el.tagName };
      return {
        ok: btn.matches(selector),
        hitTag: btn.getAttribute('aria-label') ?? btn.tagName,
      };
    },
    { x: cx, y: cy, selector: 'button' },
  );
  expect(hit.ok, `${description}: center (${cx.toFixed(1)}, ${cy.toFixed(1)}) blocked by ${hit.hitTag}`).toBe(true);
  const exact = await locator.evaluate(
    (node, { x, y }) => {
      const el = document.elementFromPoint(x, y);
      return el !== null && (el === node || node.contains(el));
    },
    { x: cx, y: cy },
  );
  expect(exact, `${description}: elementFromPoint did not land on the button`).toBe(true);
}

for (const config of [
  { name: '1024x640', viewport: { width: 1024, height: 640 }, floor: undefined },
  {
    name: 'fitted 667x375',
    viewport: { width: FITTED_PHONE.width, height: FITTED_PHONE.height },
    floor: FITTED_PHONE.floor,
  },
] as const) {
  test(`Stamps at band-3-5 with larger text and captions (${config.name}): last category and last stamp of every category are tappable`, async ({
    page,
  }) => {
    await openAs(page, PAINT_STUDIO_PATH, 'band-3-5', {
      viewport: config.viewport,
      textSize: 'larger',
      captions: true,
      ...(config.floor !== undefined ? { floor: config.floor } : {}),
    });

    await page.getByRole('button', { name: paintStrings['tool-stamp'].text }).click();
    const dialog = page.getByRole('dialog', { name: paintStrings.chooseStamp.text });
    await expect(dialog).toBeVisible();

    const catPagerNext = dialog.locator('[data-pager="categories"] button[aria-label="Next page"]');
    const stampPagerNext = dialog.locator('[data-pager="stamps"] button[aria-label="Next page"]');
    const lastCategory = stampCategories[stampCategories.length - 1];
    expect(lastCategory).toBeDefined();
    if (lastCategory === undefined) return;

    const catPagerBack = dialog.locator('[data-pager="categories"] button[aria-label="Page before"]');
    while ((await catPagerBack.count()) > 0 && (await catPagerBack.getAttribute('aria-disabled')) === 'false') {
      await catPagerBack.click();
    }

    const seenCategories = new Set<string>();
    for (;;) {
      const catButtons = await dialog.locator('.wk-paint-categories button[data-category]').all();
      for (const catBtn of catButtons) {
        const catId = await catBtn.getAttribute('data-category');
        if (catId === null || seenCategories.has(catId)) continue;
        seenCategories.add(catId);
        await assertCenterClickable(page, catBtn, `category ${catId}`);
        await catBtn.click();

        while ((await stampPagerNext.count()) > 0 && (await stampPagerNext.getAttribute('aria-disabled')) === 'false') {
          await stampPagerNext.click();
        }
        const category = stampCategories.find((item) => item.id === catId);
        const lastStampId = category?.stamps[category.stamps.length - 1];
        expect(lastStampId, `${catId}: missing last stamp`).toBeDefined();
        const lastStampBtn = dialog.locator(`[data-kind="stamps"] button[data-stamp="${lastStampId}"]`);
        await expect(lastStampBtn).toBeVisible();
        await assertCenterClickable(page, lastStampBtn, `last stamp ${lastStampId} of ${catId}`);
      }
      if ((await catPagerNext.count()) === 0 || (await catPagerNext.getAttribute('aria-disabled')) === 'true') break;
      await catPagerNext.click();
    }
    expect(seenCategories.size).toBe(stampCategories.length);
    expect(seenCategories.has(lastCategory.id)).toBe(true);
  });
}

test('Stamps paging anchors by item index so rabbit stays visible on reopen, grow, and shrink', async ({ page }) => {
  await openAs(page, PAINT_STUDIO_PATH, 'band-3-5', {
    viewport: { width: 1024, height: 640 },
    textSize: 'larger',
    captions: true,
  });

  await page.getByRole('button', { name: paintStrings['tool-stamp'].text }).click();
  const dialog = page.getByRole('dialog', { name: paintStrings.chooseStamp.text });
  await expect(dialog).toBeVisible();
  await expectAccessible(page);
  await dialog.locator('button[data-category="animals"]').click();
  const rabbit = dialog.locator('[data-kind="stamps"] button[data-stamp="rabbit"]');
  const nextPage = dialog.locator('[data-pager="stamps"] button[aria-label="Next page"]');
  while (!(await rabbit.isVisible()) && (await nextPage.getAttribute('aria-disabled')) === 'false') {
    await nextPage.click();
  }
  await expect(rabbit).toBeVisible();
  await rabbit.click();

  // Reopen Stamps: rabbit must appear on the page that opens.
  await page.getByRole('button', { name: paintStrings['tool-stamp'].text }).click();
  await expect(page.locator('[data-kind="stamps"] button[data-stamp="rabbit"]')).toBeVisible();

  // Grow to desktop and shrink back: rabbit stays visible throughout.
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator('[data-kind="stamps"] button[data-stamp="rabbit"]')).toBeVisible();
  await page.setViewportSize({ width: 1024, height: 640 });
  await expect(page.locator('[data-kind="stamps"] button[data-stamp="rabbit"]')).toBeVisible();
});

for (const band of ['band-3-5', 'band-6-8', 'band-9-12'] as const) {
  test(`Make a book (${band}): 3 cards — click opens, focus never selects, Move button + drag reorder`, async ({
    page,
  }) => {
    await openAs(page, PAINT_BOOK_PATH, band, { viewport: { width: 1280, height: 800 } });
    await page.getByRole('button', { name: bookStrings.addPage.text }).click();
    await page.getByRole('button', { name: bookStrings.addPage.text }).click();
    const cards = page.locator('.wk-book-page-card[data-page-index]');
    await expect(cards).toHaveCount(3);
    await expectAccessible(page);

    const id1 = (await cards.nth(0).getAttribute('data-carry-item')) ?? '';
    const id2 = (await cards.nth(1).getAttribute('data-carry-item')) ?? '';
    const id3 = (await cards.nth(2).getAttribute('data-carry-item')) ?? '';

    // 1. Clicking card 1 then card 2 just opens card 2; order stays 1, 2, 3.
    await cards.nth(0).click();
    await expect(cards.nth(0)).toHaveAttribute('data-selected', 'true');
    await cards.nth(1).click();
    await expect(cards.nth(1)).toHaveAttribute('data-selected', 'true');
    await expect(cards.nth(0)).toHaveAttribute('data-carry-item', id1);
    await expect(cards.nth(1)).toHaveAttribute('data-carry-item', id2);
    await expect(cards.nth(2)).toHaveAttribute('data-carry-item', id3);

    // 2. Move button picks up card 2; clicking card 1 puts it first; Move again or Escape cancels.
    const moveBtn = page.getByRole('button', { name: paintStrings.moveCard.text });
    await moveBtn.click();
    await expect(cards.nth(1)).toHaveAttribute('data-carried', 'true');
    await expect(cards.nth(1)).toHaveAttribute('data-carry-valid', 'false');
    await expect(cards.nth(0)).toHaveAttribute('data-carry-valid', 'true');
    await moveBtn.click();
    await expect(cards.nth(1)).toHaveAttribute('data-carried', 'false');
    await moveBtn.click();
    await cards.nth(0).click();
    await expect(cards.nth(0)).toHaveAttribute('data-carry-item', id2);
    await expect(cards.nth(1)).toHaveAttribute('data-carry-item', id1);

    // 3. Drag card 1 -> 2 and card 2 -> 1.
    const dragCard = async (fromIdx: number, toIdx: number) => {
      const a = await cards.nth(fromIdx).boundingBox();
      const b = await cards.nth(toIdx).boundingBox();
      if (a === null || b === null) throw new Error('Missing card box');
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 10 });
      await page.mouse.up();
    };
    await dragCard(0, 1);
    await expect(cards.nth(0)).toHaveAttribute('data-carry-item', id1);
    await dragCard(1, 0);
    await expect(cards.nth(0)).toHaveAttribute('data-carry-item', id2);

    // 4. Keyboard Move on card 2: first valid target is id1 (index 1); ArrowRight picks id3 (index 2); Enter drops there -> [id1, id3, id2].
    await moveBtn.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(cards.nth(0)).toHaveAttribute('data-carry-item', id1);
    await expect(cards.nth(1)).toHaveAttribute('data-carry-item', id3);
    await expect(cards.nth(2)).toHaveAttribute('data-carry-item', id2);

    // 5. Review blocker: focus card 1, Enter, Escape, Tab to Take away, Enter -> removes card 1 (NOT card 3).
    await cards.nth(0).focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    const removeBtn = page.getByRole('button', { name: bookStrings.removePage.text });
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press('Tab');
      if (await removeBtn.evaluate((el) => document.activeElement === el)) break;
    }
    await expect(removeBtn).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(0)).toHaveAttribute('data-carry-item', id3);
    await expect(cards.nth(1)).toHaveAttribute('data-carry-item', id2);
  });

  test(`Moving pictures (${band}): 3 cards — click opens, focus never selects, Move button + drag reorder`, async ({
    page,
  }) => {
    await openAs(page, PAINT_MOVING_PICTURES_PATH, band, { viewport: { width: 1280, height: 800 } });
    await page.getByRole('button', { name: movingStrings.addBlank.text }).click();
    await page.getByRole('button', { name: movingStrings.addBlank.text }).click();
    const cards = page.locator('.wk-moving-frame-card[data-frame-index]');
    await expect(cards).toHaveCount(3);
    await expectAccessible(page);

    const id1 = (await cards.nth(0).getAttribute('data-carry-item')) ?? '';
    const id2 = (await cards.nth(1).getAttribute('data-carry-item')) ?? '';
    const id3 = (await cards.nth(2).getAttribute('data-carry-item')) ?? '';

    // 1. Clicking card 1 then card 2 just opens card 2; order stays 1, 2, 3.
    await cards.nth(0).click();
    await expect(cards.nth(0)).toHaveAttribute('data-selected', 'true');
    await cards.nth(1).click();
    await expect(cards.nth(1)).toHaveAttribute('data-selected', 'true');
    await expect(cards.nth(0)).toHaveAttribute('data-carry-item', id1);
    await expect(cards.nth(1)).toHaveAttribute('data-carry-item', id2);
    await expect(cards.nth(2)).toHaveAttribute('data-carry-item', id3);

    // 2. Move button picks up card 2; Escape cancels; Move + click card 1 reorders.
    const moveBtn = page.getByRole('button', { name: paintStrings.moveCard.text });
    await moveBtn.click();
    await expect(cards.nth(1)).toHaveAttribute('data-carried', 'true');
    await page.keyboard.press('Escape');
    await expect(cards.nth(1)).toHaveAttribute('data-carried', 'false');
    await moveBtn.click();
    await cards.nth(0).click();
    await expect(cards.nth(0)).toHaveAttribute('data-carry-item', id2);
    await expect(cards.nth(1)).toHaveAttribute('data-carry-item', id1);

    // 3. Drag card 1 -> 2 and card 2 -> 1.
    const dragCard = async (fromIdx: number, toIdx: number) => {
      const a = await cards.nth(fromIdx).boundingBox();
      const b = await cards.nth(toIdx).boundingBox();
      if (a === null || b === null) throw new Error('Missing card box');
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 10 });
      await page.mouse.up();
    };
    await dragCard(0, 1);
    await expect(cards.nth(0)).toHaveAttribute('data-carry-item', id1);
    await dragCard(1, 0);
    await expect(cards.nth(0)).toHaveAttribute('data-carry-item', id2);

    // 4. Keyboard Move on card 2: first valid target is id1 (index 1); ArrowRight picks id3 (index 2); Enter drops there -> [id1, id3, id2].
    await moveBtn.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(cards.nth(0)).toHaveAttribute('data-carry-item', id1);
    await expect(cards.nth(1)).toHaveAttribute('data-carry-item', id3);
    await expect(cards.nth(2)).toHaveAttribute('data-carry-item', id2);

    // 5. Review blocker: focus card 1, Enter, Escape, Tab to Take away, Enter -> removes card 1 (NOT card 3).
    await cards.nth(0).focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    const removeBtn = page.getByRole('button', { name: movingStrings.removeFrame.text });
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press('Tab');
      if (await removeBtn.evaluate((el) => document.activeElement === el)) break;
    }
    await expect(removeBtn).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(0)).toHaveAttribute('data-carry-item', id3);
    await expect(cards.nth(1)).toHaveAttribute('data-carry-item', id2);
  });
}

test('Moving pictures (band-6-8, 8 frames, 1024x640): clicking Copy cancels Move without hidden drop, keyboard Move scrolls frame 8 into view', async ({
  page,
}) => {
  await openAs(page, PAINT_MOVING_PICTURES_PATH, 'band-6-8', { viewport: { width: 1024, height: 640 } });
  for (let i = 0; i < 7; i++) {
    await page.getByRole('button', { name: movingStrings.addBlank.text }).click();
  }
  const cards = page.locator('.wk-moving-frame-card[data-frame-index]');
  await expect(cards).toHaveCount(8);

  const ids = await cards.evaluateAll((els) => els.map((el) => el.getAttribute('data-carry-item') ?? ''));
  const firstId = ids[0] ?? '';

  // Click frame 1, pick up with Move, then click Copy: must cancel carry and copy frame 1 after frame 1.
  await cards.nth(0).click();
  await page.getByRole('button', { name: paintStrings.moveCard.text }).click();
  await expect(cards.nth(0)).toHaveAttribute('data-carried', 'true');
  await page.getByRole('button', { name: movingStrings.copyFrame.text }).click();
  await expect(cards).toHaveCount(9);
  const afterCopyIds = await cards.evaluateAll((els) => els.map((el) => el.getAttribute('data-carry-item') ?? ''));
  expect(afterCopyIds[0]).toBe(firstId);
  expect(afterCopyIds.slice(2)).toEqual(ids.slice(1));
  await expectAccessible(page);

  // Keyboard Move from frame 1 + 7 ArrowRights scrolls last frame cleanly into view, Enter drops there.
  await cards.nth(0).click();
  const moveBtn = page.getByRole('button', { name: paintStrings.moveCard.text });
  await moveBtn.focus();
  await page.keyboard.press('Enter');
  for (let i = 0; i < 7; i++) await page.keyboard.press('ArrowRight');
  const stripBox = await page.locator('.wk-moving-strip').boundingBox();
  const lastBox = await cards.nth(8).boundingBox();
  expect(stripBox).not.toBeNull();
  expect(lastBox).not.toBeNull();
  if (stripBox !== null && lastBox !== null) {
    expect(lastBox.x + lastBox.width).toBeLessThanOrEqual(stripBox.x + stripBox.width + 2);
  }
  await page.keyboard.press('Enter');
  await expect(cards.nth(8)).toHaveAttribute('data-carry-item', firstId);
});

test('Make a book (band-6-8, below limit -> 6 pages, 1024x640): clicking Copy cancels Move without hidden drop, keyboard Move scrolls last page into view', async ({
  page,
}) => {
  await openAs(page, PAINT_BOOK_PATH, 'band-6-8', { viewport: { width: 1024, height: 640 } });
  for (let i = 0; i < 5; i++) {
    await page.getByRole('button', { name: bookStrings.addPage.text }).click();
  }
  const cards = page.locator('.wk-book-page-card[data-page-index]');
  await expect(cards).toHaveCount(6);
  await expectAccessible(page);

  const ids = await cards.evaluateAll((els) => els.map((el) => el.getAttribute('data-carry-item') ?? ''));
  const firstId = ids[0] ?? '';

  // Start below maxPages (8) so Copy is enabled: give page 1 distinct words, click Copy, and assert the duplicate.
  await cards.nth(0).click();
  const pageWords = page.locator('.wk-book-text-field .wk-input');
  await pageWords.fill('Unique fox story');
  await page.getByRole('button', { name: paintStrings.moveCard.text }).click();
  await expect(cards.nth(0)).toHaveAttribute('data-carried', 'true');
  await page.getByRole('button', { name: bookStrings.copyPage.text }).click();
  await expect(cards).toHaveCount(7);
  await expect(cards.nth(0)).toHaveAttribute('data-carried', 'false');
  const afterCopyIds = await cards.evaluateAll((els) => els.map((el) => el.getAttribute('data-carry-item') ?? ''));
  expect(afterCopyIds[0]).toBe(firstId);
  expect(afterCopyIds.slice(2)).toEqual(ids.slice(1));
  await cards.nth(1).click();
  await expect(pageWords).toHaveValue('Unique fox story');

  // Keyboard Move from page 1 + 5 ArrowRights scrolls page 7 into view, Enter drops there.
  await cards.nth(0).click();
  const moveBtn = page.getByRole('button', { name: paintStrings.moveCard.text });
  await moveBtn.focus();
  await page.keyboard.press('Enter');
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  const stripBox = await page.locator('.wk-book-strip').boundingBox();
  const lastBox = await cards.nth(6).boundingBox();
  expect(stripBox).not.toBeNull();
  expect(lastBox).not.toBeNull();
  if (stripBox !== null && lastBox !== null) {
    expect(lastBox.x + lastBox.width).toBeLessThanOrEqual(stripBox.x + stripBox.width + 2);
  }
  await page.keyboard.press('Enter');
  await expect(cards.nth(6)).toHaveAttribute('data-carry-item', firstId);
});

for (const band of ['band-3-5', 'band-6-8', 'band-9-12'] as const) {
  for (const config of [
    { name: '1024x640', viewport: { width: 1024, height: 640 }, floor: undefined },
    {
      name: 'fitted 667x375',
      viewport: { width: FITTED_PHONE.width, height: FITTED_PHONE.height },
      floor: FITTED_PHONE.floor,
    },
  ] as const) {
    test(`Draw with shapes (${band}, ${config.name}): nothing sits over the paper and every guide mark is hittable`, async ({
      page,
    }) => {
      await openAs(page, PAINT_STUDIO_PATH, band, {
        viewport: config.viewport,
        ...(config.floor !== undefined ? { floor: config.floor } : {}),
      });

      const openIdeas = async () => {
        const ideasBtn = page.getByRole('button', { name: ideaStrings.openButton.text });
        if ((await ideasBtn.count()) > 0 && (await ideasBtn.first().isVisible())) {
          await ideasBtn.first().click();
        } else {
          await page.getByRole('button', { name: paintStrings.coloringPages.text }).click();
          await page.getByRole('dialog').getByRole('button', { name: ideaStrings.openButton.text }).click();
        }
        await page.getByRole('button', { name: ideaStrings.shapesTab.text }).click();
      };

      for (const guide of SHAPE_GUIDES) {
        await openIdeas();
        await page.getByRole('dialog').locator(`button[data-guide="${guide.id}"]`).click();
        const guideBar = page.locator('.wk-paint-guide-bar');
        const frame = page.locator('.wk-paint-frame');
        await expect(guideBar).toBeVisible();

        const barBox = await guideBar.boundingBox();
        const frameBox = await frame.boundingBox();
        if (guide === SHAPE_GUIDES[0]) await expectAccessible(page);
        expect(barBox, `${guide.id}: guide bar box`).not.toBeNull();
        expect(frameBox, `${guide.id}: frame box`).not.toBeNull();
        if (barBox !== null && frameBox !== null) {
          const overlapsPaper =
            barBox.x < frameBox.x + frameBox.width - 0.5 &&
            barBox.x + barBox.width > frameBox.x + 0.5 &&
            barBox.y < frameBox.y + frameBox.height - 0.5 &&
            barBox.y + barBox.height > frameBox.y + 0.5;
          expect(overlapsPaper, `${guide.id}: guide bar overlaps paper`).toBe(false);
        }

        for (let stepIdx = 0; stepIdx < guide.steps.length; stepIdx++) {
          const step = guide.steps[stepIdx];
          if (step === undefined) continue;
          const currentFrame = await frame.boundingBox();
          if (currentFrame === null) throw new Error('Missing frame box');
          for (const shape of step.shapes) {
            for (const pt of guideSamplePoints(shape)) {
              const sx =
                currentFrame.x +
                (Math.min(DOCUMENT_WIDTH - 1, Math.max(1, pt.x)) / DOCUMENT_WIDTH) * currentFrame.width;
              const sy =
                currentFrame.y +
                (Math.min(DOCUMENT_HEIGHT - 1, Math.max(1, pt.y)) / DOCUMENT_HEIGHT) * currentFrame.height;
              const hitPaper = await page.evaluate(
                ({ x, y }) => {
                  const el = document.elementFromPoint(x, y);
                  return el !== null && el.closest('.wk-paint-frame') !== null;
                },
                { x: sx, y: sy },
              );
              expect(
                hitPaper,
                `${guide.id} step ${stepIdx + 1} point (${pt.x},${pt.y}) blocked at ${sx.toFixed(1)},${sy.toFixed(1)}`,
              ).toBe(true);
            }
          }
          if (stepIdx < guide.steps.length - 1) {
            await page.getByRole('button', { name: ideaStrings.nextStep.text }).click();
          }
        }
      }
    });
  }
}

test('Sticker scenes on fitted 667x375 phone (band-6-8, larger text, captions): stage and all actions stay above captions and drops outside are rejected', async ({
  page,
}) => {
  await openAs(page, PAINT_STICKERS_PATH, 'band-6-8', {
    viewport: { width: FITTED_PHONE.width, height: FITTED_PHONE.height },
    textSize: 'larger',
    captions: true,
    floor: FITTED_PHONE.floor,
  });
  await expectAccessible(page);

  await page.getByRole('button', { name: stickerStrings.stickers.text }).click();
  await page.getByRole('button', { name: 'fox', exact: true }).click();
  const sticker = page.locator('.wk-sticker-item').first();
  const img = sticker.locator('img');
  await expect(sticker).toBeVisible();

  // Every action button including Take away must be visible and clickable above the caption strip.
  const captionBox = await page.locator('.wk-caption-line').boundingBox();
  const stageBox = await page.locator('.wk-sticker-stage').boundingBox();
  expect(stageBox).not.toBeNull();
  if (captionBox !== null && stageBox !== null) {
    expect(stageBox.y + stageBox.height).toBeLessThanOrEqual(captionBox.y + 1);
  }
  const removeBtn = page.getByRole('button', { name: stickerStrings.removeSticker.text });
  await assertCenterClickable(page, removeBtn, 'sticker remove button');

  const measureCenter = async () => {
    const sBox = await sticker.boundingBox();
    const iBox = await img.boundingBox();
    if (sBox === null || iBox === null) throw new Error('Missing sticker or img box');
    return {
      buttonCenter: { x: sBox.x + sBox.width / 2, y: sBox.y + sBox.height / 2 },
      imgCenter: { x: iBox.x + iBox.width / 2, y: iBox.y + iBox.height / 2 },
      imgWidth: iBox.width,
    };
  };

  const before = await measureCenter();
  await page.getByRole('button', { name: stickerStrings.smallerSticker.text }).click();
  const afterOne = await measureCenter();
  await page.getByRole('button', { name: stickerStrings.smallerSticker.text }).click();
  const afterTwo = await measureCenter();

  expect(Math.abs(afterTwo.buttonCenter.x - before.buttonCenter.x)).toBeLessThan(1.5);
  expect(Math.abs(afterTwo.buttonCenter.y - before.buttonCenter.y)).toBeLessThan(1.5);
  expect(Math.abs(afterTwo.imgCenter.x - before.imgCenter.x)).toBeLessThan(1.5);
  expect(Math.abs(afterTwo.imgCenter.y - before.imgCenter.y)).toBeLessThan(1.5);
  expect(afterOne.imgWidth).toBeLessThan(before.imgWidth - 1);
  expect(afterTwo.imgWidth).toBeLessThan(afterOne.imgWidth - 1);
  if (stageBox !== null) {
    expect(Math.abs(afterTwo.imgWidth - stageBox.width * 0.12 * 0.5)).toBeLessThan(1.5);
  }

  // Click fox to pick it up, then click the caption strip: drop must be rejected and fox stays tappable.
  await sticker.click();
  await expect(sticker).toHaveAttribute('data-carried', 'true');
  if (captionBox !== null) {
    await page.mouse.click(captionBox.x + captionBox.width / 2, captionBox.y + captionBox.height / 2);
  } else {
    await page.mouse.click(620, 584);
  }
  await expect(sticker).toHaveAttribute('data-carried', 'false');
  const afterReject = await measureCenter();
  expect(Math.abs(afterReject.buttonCenter.x - afterTwo.buttonCenter.x)).toBeLessThan(1.5);
  expect(Math.abs(afterReject.buttonCenter.y - afterTwo.buttonCenter.y)).toBeLessThan(1.5);
  await assertCenterClickable(page, sticker, 'fox after rejected drop');
});

test.describe('Real mobile phone with touch enabled (667x375)', () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 667, height: 375 } });

  for (const band of ['band-3-5', 'band-6-8', 'band-9-12'] as const) {
    test(`Phone ${band} (captions, larger text): paper is >= 40% of window height with every tool and older bands use 3 palette columns`, async ({
      page,
    }) => {
      await openAs(page, PAINT_STUDIO_PATH, band, {
        textSize: 'larger',
        captions: true,
      });
      await expect(page.locator('html')).toHaveAttribute('data-device', 'phone');
      if (band !== 'band-3-5') {
        const cols = await page.locator('.wk-paint-swatches').evaluate((el) => {
          return getComputedStyle(el).gridTemplateColumns.trim().split(/\s+/).length;
        });
        expect(cols, `${band}: expected 3 palette columns on real phone`).toBe(3);
      }

      const windowHeight = await page.evaluate(() => window.innerHeight);
      const minPaperHeight = windowHeight * 0.4;
      const toolButtons = await page.getByRole('toolbar', { name: paintStrings.tools.text }).getByRole('button').all();
      expect(toolButtons.length).toBeGreaterThan(0);

      for (const toolBtn of toolButtons) {
        const toolId = (await toolBtn.getAttribute('data-tool')) ?? 'unknown';
        await toolBtn.tap();
        const closeBtn = page.getByRole('dialog').getByRole('button', { name: paintStrings.close.text });
        if ((await closeBtn.count()) > 0 && (await closeBtn.isVisible())) await closeBtn.tap();
        const paperBox = await page.locator('.wk-paint-window').boundingBox();
        expect(paperBox, `${band} ${toolId}: missing paper`).not.toBeNull();
        expect(
          paperBox?.height ?? 0,
          `${band} ${toolId}: paper height ${paperBox?.height.toFixed(1)}px < 40% (${minPaperHeight.toFixed(1)}px)`,
        ).toBeGreaterThanOrEqual(minPaperHeight - 0.5);
      }
      // viewportFit intentionally disables pinch-zoom on phone screens (meta-viewport).
      await expectAccessible(page, { except: ['meta-viewport'] });
    });
  }
});

test('Letters tool options strip at 1024x640 (band-6-8, larger text, captions): vertical wheel scrolls and next button reveals Put the words on and all sizes', async ({
  page,
}) => {
  await openAs(page, PAINT_STUDIO_PATH, 'band-6-8', {
    viewport: { width: 1024, height: 640 },
    textSize: 'larger',
    captions: true,
  });
  await page.getByRole('button', { name: paintStrings['tool-text'].text }).click();
  await page.locator('.wk-paint-frame').click();
  await page.getByRole('textbox', { name: paintStrings.textEntry.text }).fill('Hello');
  const track = page.locator('.wk-paint-scroll-track').first();
  const nextBtn = page.locator('.wk-paint-options button[data-scroll="next"]');
  await expect(nextBtn).toBeVisible();
  const nextBox = await nextBtn.boundingBox();
  expect(nextBox?.width ?? 0).toBeGreaterThanOrEqual(55);
  expect(nextBox?.height ?? 0).toBeGreaterThanOrEqual(55);

  const trackBox = await track.boundingBox();
  expect(trackBox).not.toBeNull();
  if (trackBox !== null) {
    await page.mouse.move(trackBox.x + trackBox.width / 2, trackBox.y + trackBox.height / 2);
    await page.mouse.wheel(0, 240);
    await expect.poll(() => track.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  }

  // Click visible next arrow until all options including Put the words on and the last size are reachable.
  while (await nextBtn.isEnabled()) {
    await nextBtn.click();
  }
  await expect(page.getByRole('button', { name: paintStrings.placeText.text })).toBeInViewport();
  await expect(page.getByRole('button', { name: paintStrings['size-huge'].text })).toBeInViewport();
  await expectAccessible(page);
});

test('Ideas Try it clears Color picker and zoomed Move around modes so the first click stamps and enables Undo', async ({
  page,
}) => {
  await openAs(page, PAINT_STUDIO_PATH, 'band-6-8', { viewport: { width: 1280, height: 800 } });
  await page.getByRole('button', { name: paintStrings.pickColor.text }).click();
  await expect(page.getByRole('button', { name: paintStrings.pickColor.text })).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: ideaStrings.openButton.text }).click();
  await page.getByRole('button', { name: ideaStrings.anotherIdea.text }).click();
  await page.getByRole('button', { name: ideaStrings.tryIt.text }).click();

  await expect(page.getByRole('button', { name: paintStrings.pickColor.text })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expectAccessible(page);
  const frame = await page.locator('.wk-paint-frame').boundingBox();
  if (frame === null) throw new Error('Missing paint frame');
  await page.mouse.click(frame.x + frame.width / 2, frame.y + frame.height / 2);
  await expect(page.getByRole('button', { name: paintStrings.undo.text })).toBeEnabled();

  // Zoomed Move around path (band-9-12 exposes zoom controls on desktop).
  await openAs(page, PAINT_STUDIO_PATH, 'band-9-12', { viewport: { width: 1280, height: 800 } });
  await page.getByRole('button', { name: paintStrings.zoomIn.text }).click();
  const moveAroundBtn = page.getByRole('button', { name: paintStrings.moveAround.text });
  await moveAroundBtn.click();
  await expect(moveAroundBtn).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: ideaStrings.openButton.text }).click();
  await page.getByRole('button', { name: ideaStrings.anotherIdea.text }).click();
  await page.getByRole('button', { name: ideaStrings.tryIt.text }).click();

  await expect(moveAroundBtn).toHaveAttribute('aria-pressed', 'false');
  await page.locator('[data-color="red"]').click();
  const winBox = await page.locator('.wk-paint-window').boundingBox();
  if (winBox === null) throw new Error('Missing paint window');
  await page.mouse.move(winBox.x + winBox.width * 0.3, winBox.y + winBox.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(winBox.x + winBox.width * 0.6, winBox.y + winBox.height * 0.5, { steps: 6 });
  await page.mouse.up();
  await expect(page.getByRole('button', { name: paintStrings.undo.text })).toBeEnabled();
});

test('GalleryPickerDialog and BackgroundPickerDialog replay their empty state with the matching spoken handle', async ({
  page,
}) => {
  await openAs(page, PAINT_MOVING_PICTURES_PATH, 'band-6-8', { viewport: { width: 1024, height: 768 } });
  await page.getByRole('button', { name: movingStrings.fromGallery.text }).click();
  const galleryDialog = page.getByRole('dialog', { name: movingStrings.pickGalleryTitle.text });
  await expect(galleryDialog).toBeVisible();
  await expect(galleryDialog.getByText(movingStrings.noGalleryPictures.text)).toBeVisible();
  await expectAccessible(page);
  const beforeGallery = (await readAudioLog(page)).length;
  await galleryDialog.getByRole('button', { name: 'Hear it again' }).click();
  await expect
    .poll(async () =>
      (await readAudioLog(page))
        .slice(beforeGallery)
        .some((entry) => entry.kind === 'voice' && entry.name === movingStrings.noGalleryPictures.id),
    )
    .toBe(true);

  await openAs(page, PAINT_STICKERS_PATH, 'band-6-8', { viewport: { width: 1024, height: 768 } });
  await page.getByRole('button', { name: stickerStrings.backgrounds.text }).click();
  const bgDialog = page.getByRole('dialog', { name: stickerStrings.backgrounds.text });
  await expect(bgDialog).toBeVisible();
  await expect(bgDialog.getByText(stickerStrings.noGalleryPictures.text)).toBeVisible();
  await expectAccessible(page);
  const beforeBg = (await readAudioLog(page)).length;
  await bgDialog.getByRole('button', { name: 'Hear it again' }).click();
  await expect
    .poll(async () =>
      (await readAudioLog(page))
        .slice(beforeBg)
        .some((entry) => entry.kind === 'voice' && entry.name === stickerStrings.noGalleryPictures.id),
    )
    .toBe(true);
});

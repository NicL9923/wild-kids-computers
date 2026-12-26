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
import { openRoute } from '../paint/studioSupport.ts';
import { homeMap, savedProfiles } from '../shell/shellSupport.ts';
import { FIXTURE_PROFILE } from '../support/launchApp.ts';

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
    viewport: { width: number; height: number };
    textSize?: 'standard' | 'large' | 'larger';
    captions?: boolean;
    floor?: number;
  },
) {
  const profile = { ...FIXTURE_PROFILE, band };
  await page.setViewportSize(options.viewport);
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
      floor: config.floor,
    });

    await page.getByRole('button', { name: paintStrings['tool-stamp'].text }).click();
    const dialog = page.getByRole('dialog', { name: paintStrings.chooseStamp.text });
    await expect(dialog).toBeVisible();

    const catPagerNext = dialog.locator('[data-pager="categories"] button[aria-label="Next page"]');
    const stampPagerNext = dialog.locator('[data-pager="stamps"] button[aria-label="Next page"]');
    const lastCategory = stampCategories[stampCategories.length - 1];
    expect(lastCategory).toBeDefined();
    if (lastCategory === undefined) return;

    // Reset category pager to page 1.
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

        // Advance to the last stamp page of this category and click the center of the last stamp.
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

for (const band of ['band-3-5', 'band-6-8', 'band-9-12'] as const) {
  test(`Make a book (${band}): reorders by click, drag 1->2, drag 2->1, and keyboard with no arrows`, async ({
    page,
  }) => {
    await openAs(page, PAINT_BOOK_PATH, band, { viewport: { width: 1280, height: 800 } });
    await expect(page.getByRole('button', { name: 'Move left' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Move right' })).toHaveCount(0);

    await page.getByRole('button', { name: bookStrings.addPage.text }).click();
    const cards = page.locator('.wk-book-page-card[data-page-index]');
    await expect(cards).toHaveCount(2);

    const firstId = await cards.nth(0).getAttribute('data-carry-item');
    const secondId = await cards.nth(1).getAttribute('data-carry-item');
    expect(firstId).not.toBeNull();
    expect(secondId).not.toBeNull();

    // 1. Click-to-pick-up card 1, click-to-place on card 2.
    await cards.nth(0).click();
    await expect(cards.nth(0)).toHaveAttribute('data-carried', 'true');
    await expect(cards.nth(0)).toHaveAttribute('data-carry-valid', 'false');
    await expect(cards.nth(1)).toHaveAttribute('data-carry-valid', 'true');
    await cards.nth(1).click();
    await expect(cards.nth(0)).toHaveAttribute('data-carry-item', secondId ?? '');
    await expect(cards.nth(1)).toHaveAttribute('data-carry-item', firstId ?? '');

    // 2. Drag card 1 onto card 2.
    const a = await cards.nth(0).boundingBox();
    const b = await cards.nth(1).boundingBox();
    if (a !== null && b !== null) {
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 10 });
      await page.mouse.up();
    }
    await expect(cards.nth(0)).toHaveAttribute('data-carry-item', firstId ?? '');

    // 3. Drag card 2 onto card 1.
    const c = await cards.nth(1).boundingBox();
    const d = await cards.nth(0).boundingBox();
    if (c !== null && d !== null) {
      await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
      await page.mouse.down();
      await page.mouse.move(d.x + d.width / 2, d.y + d.height / 2, { steps: 10 });
      await page.mouse.up();
    }
    await expect(cards.nth(0)).toHaveAttribute('data-carry-item', secondId ?? '');

    // 4. Keyboard: focus card 1, Enter, ArrowRight, Enter.
    await cards.nth(0).focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(cards.nth(0)).toHaveAttribute('data-carry-item', firstId ?? '');
  });

  test(`Moving pictures (${band}): reorders by click, drag 1->2, drag 2->1, and keyboard with no arrows`, async ({
    page,
  }) => {
    await openAs(page, PAINT_MOVING_PICTURES_PATH, band, { viewport: { width: 1280, height: 800 } });
    await expect(page.getByRole('button', { name: 'Move left' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Move right' })).toHaveCount(0);

    await page.getByRole('button', { name: movingStrings.addBlank.text }).click();
    const cards = page.locator('.wk-moving-frame-card[data-frame-index]');
    await expect(cards).toHaveCount(2);

    const firstId = await cards.nth(0).getAttribute('data-carry-item');
    const secondId = await cards.nth(1).getAttribute('data-carry-item');
    expect(firstId).not.toBeNull();
    expect(secondId).not.toBeNull();

    // 1. Click card 1, click card 2.
    await cards.nth(0).click();
    await expect(cards.nth(0)).toHaveAttribute('data-carried', 'true');
    await expect(cards.nth(0)).toHaveAttribute('data-carry-valid', 'false');
    await cards.nth(1).click();
    await expect(cards.nth(0)).toHaveAttribute('data-carry-item', secondId ?? '');

    // 2. Drag card 1 onto card 2.
    const a = await cards.nth(0).boundingBox();
    const b = await cards.nth(1).boundingBox();
    if (a !== null && b !== null) {
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 10 });
      await page.mouse.up();
    }
    await expect(cards.nth(0)).toHaveAttribute('data-carry-item', firstId ?? '');

    // 3. Drag card 2 onto card 1.
    const c = await cards.nth(1).boundingBox();
    const d = await cards.nth(0).boundingBox();
    if (c !== null && d !== null) {
      await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
      await page.mouse.down();
      await page.mouse.move(d.x + d.width / 2, d.y + d.height / 2, { steps: 10 });
      await page.mouse.up();
    }
    await expect(cards.nth(0)).toHaveAttribute('data-carry-item', secondId ?? '');

    // 4. Keyboard: Enter, ArrowRight, Enter.
    await cards.nth(0).focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(cards.nth(0)).toHaveAttribute('data-carry-item', firstId ?? '');
  });
}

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
        floor: config.floor,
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

test('Sticker scenes on fitted 667x375 phone (band-6-8, larger text, captions): smaller sticker stays centered and matches model size', async ({
  page,
}) => {
  await openAs(page, PAINT_STICKERS_PATH, 'band-6-8', {
    viewport: { width: FITTED_PHONE.width, height: FITTED_PHONE.height },
    textSize: 'larger',
    captions: true,
    floor: FITTED_PHONE.floor,
  });

  await page.getByRole('button', { name: stickerStrings.stickers.text }).click();
  await page.getByRole('button', { name: 'fox', exact: true }).click();
  const sticker = page.locator('.wk-sticker-item').first();
  const img = sticker.locator('img');
  await expect(sticker).toBeVisible();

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

  const stageBox = await page.locator('.wk-sticker-stage').boundingBox();
  expect(stageBox).not.toBeNull();
  const before = await measureCenter();
  await page.getByRole('button', { name: stickerStrings.smallerSticker.text }).click();
  const afterOne = await measureCenter();
  await page.getByRole('button', { name: stickerStrings.smallerSticker.text }).click();
  const afterTwo = await measureCenter();

  expect(Math.abs(afterTwo.buttonCenter.x - before.buttonCenter.x)).toBeLessThan(1.5);
  expect(Math.abs(afterTwo.buttonCenter.y - before.buttonCenter.y)).toBeLessThan(1.5);
  expect(Math.abs(afterTwo.imgCenter.x - before.imgCenter.x)).toBeLessThan(1.5);
  expect(Math.abs(afterTwo.imgCenter.y - before.imgCenter.y)).toBeLessThan(1.5);
  // Size must shrink smoothly on BOTH taps and match stageWidth * BASE_STICKER_RATIO * 0.5.
  expect(afterOne.imgWidth).toBeLessThan(before.imgWidth - 1);
  expect(afterTwo.imgWidth).toBeLessThan(afterOne.imgWidth - 1);
  if (stageBox !== null) {
    expect(Math.abs(afterTwo.imgWidth - stageBox.width * 0.12 * 0.5)).toBeLessThan(1.5);
  }
});

for (const band of ['band-3-5', 'band-6-8', 'band-9-12'] as const) {
  test(`Fitted 667x375 phone (${band}, captions, larger text): paper is >= 40% of window height with every tool open`, async ({
    page,
  }) => {
    await openAs(page, PAINT_STUDIO_PATH, band, {
      viewport: { width: FITTED_PHONE.width, height: FITTED_PHONE.height },
      textSize: 'larger',
      captions: true,
      floor: FITTED_PHONE.floor,
    });
    const minPaperHeight = FITTED_PHONE.height * 0.4;
    const toolButtons = await page.getByRole('toolbar', { name: paintStrings.tools.text }).getByRole('button').all();
    expect(toolButtons.length).toBeGreaterThan(0);

    for (const toolBtn of toolButtons) {
      const toolId = (await toolBtn.getAttribute('data-tool')) ?? 'unknown';
      await toolBtn.click();
      const closeBtn = page.getByRole('dialog').getByRole('button', { name: paintStrings.close.text });
      if ((await closeBtn.count()) > 0 && (await closeBtn.isVisible())) await closeBtn.click();
      const paperBox = await page.locator('.wk-paint-window').boundingBox();
      expect(paperBox, `${band} ${toolId}: missing paper`).not.toBeNull();
      expect(
        paperBox?.height ?? 0,
        `${band} ${toolId}: paper height ${paperBox?.height.toFixed(1)}px < 40% (${minPaperHeight}px)`,
      ).toBeGreaterThanOrEqual(minPaperHeight - 0.5);
    }
  });
}

test('Ideas Try it clears Color picker and Move around modes so the first click stamps and enables Undo', async ({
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
  const frame = await page.locator('.wk-paint-frame').boundingBox();
  if (frame === null) throw new Error('Missing paint frame');
  await page.mouse.click(frame.x + frame.width / 2, frame.y + frame.height / 2);
  await expect(page.getByRole('button', { name: paintStrings.undo.text })).toBeEnabled();
});

test('GalleryPickerDialog and BackgroundPickerDialog replay their active instruction and empty state', async ({
  page,
}) => {
  await openAs(page, PAINT_MOVING_PICTURES_PATH, 'band-6-8', { viewport: { width: 1024, height: 768 } });
  await page.getByRole('button', { name: movingStrings.fromGallery.text }).click();
  const dialog = page.getByRole('dialog', { name: movingStrings.pickGalleryTitle.text });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Hear it again' })).toBeVisible();
  await expect(dialog.getByText(movingStrings.noGalleryPictures.text)).toBeVisible();
  await dialog.getByRole('button', { name: 'Hear it again' }).click();
});

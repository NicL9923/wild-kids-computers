import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import type { Band } from '../../src/core/bands.ts';
import { documentNames } from '../../src/core/platform/names.ts';
import { GUIDE_PATH } from '../../src/features/field-guide/paths.ts';
import { strings as labStrings } from '../../src/features/field-guide/labs/strings.ts';
import { strings as guideStrings } from '../../src/features/field-guide/strings.ts';
import { strings as bookSceneStrings } from '../../src/features/paint-studio/book/scenes/strings.ts';
import { strings as bookStrings } from '../../src/features/paint-studio/book/strings.ts';
import { strings as lookStrings } from '../../src/features/paint-studio/look/strings.ts';
import { PAINT_SWATCHES, buildWarmCoolDeck } from '../../src/features/paint-studio/mixing/paintMixing.ts';
import { strings as mixStrings } from '../../src/features/paint-studio/mixing/strings.ts';
import { PAINT_BOOK_PATH, PAINT_STICKERS_PATH, PAINT_STUDIO_PATH } from '../../src/features/paint-studio/paths.ts';
import { strings as stickerStrings } from '../../src/features/paint-studio/stickers/strings.ts';
import { emptyRobotWork, freeKey } from '../../src/features/robot-painter/savedWork.ts';
import { call, waitForBridge } from '../bridge/contract.ts';
import { openRoute } from '../paint/studioSupport.ts';
import { homeMap, savedProfiles } from '../shell/shellSupport.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { FIXTURE_PROFILE } from '../support/launchApp.ts';

const SCREENSHOT_DIR = path.resolve(import.meta.dirname, '../../reports/screens/c9-projects-and-arts');

async function snap(page: Page, name: string): Promise<void> {
  mkdirSync(SCREENSHOT_DIR, { recursive: true });
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${name}.png`) });
}

async function openAs(page: Page, band: Band, route: string, extraDocs: Record<string, string> = {}): Promise<void> {
  const profile = { ...FIXTURE_PROFILE, band };
  await page.goto('/?wkc-test=1');
  await waitForBridge(page);
  const docs = { ...savedProfiles([profile], profile.id), ...extraDocs };
  for (const [name, text] of Object.entries(docs)) {
    expect(await call(page, 'documents.write', name, text)).toMatchObject({ ok: true });
  }
  await page.reload();
  await expect(homeMap(page)).toBeVisible();
  if (route === GUIDE_PATH) {
    await page.evaluate((hash) => {
      window.location.hash = hash;
    }, `#${route}`);
    await expect(page.locator('.fg')).toBeVisible();
  } else {
    await openRoute(page, `#${route}`);
  }
}

test('Field Guide shows six real multi-sitting projects and labels small capstones Try it at home', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openAs(page, 'band-3-5', GUIDE_PATH);
  await page.locator('[data-key="capstones"] button').click();
  await expect(page.getByRole('button', { name: 'My picture story' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Make it move' })).toBeVisible();
  await snap(page, 'projects-topic-3-5');
  await expectAccessible(page);

  // Open a real multi-sitting project (My picture story), pass check, mark sittings done, see improve prompt.
  await page.getByRole('button', { name: 'My picture story' }).click();
  await page.getByRole('button', { name: guideStrings.check.text }).click();
  await page.getByRole('button', { name: 'A book' }).click();
  await expect(page.locator('[data-project-tool="book"]')).toBeVisible();
  await expect(page.locator('.fg-project-sitting')).toHaveCount(3);
  await page.getByRole('button', { name: guideStrings.projectSittingDone.text }).click();
  await expect(page.locator('[data-project-improve="true"]')).toBeVisible();
  await snap(page, 'project-sittings-3-5');
  await expectAccessible(page);

  // Small capstone shows "Try it at home".
  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: 'A tiny shop' }).click();
  await page.getByRole('button', { name: guideStrings.check.text }).click();
  await page.getByRole('button', { name: 'A flower' }).click();
  await expect(page.locator('[data-try-at-home="true"]')).toBeVisible();
  await expect(page.locator('.fg-practice-tag')).toHaveText(guideStrings.tryAtHome.text);
  await snap(page, 'try-at-home-3-5');
});

test('Music Lab runs Listen and compare contrasts and visual Copy my tune cues', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openAs(page, 'band-6-8', GUIDE_PATH);
  await page.locator('[data-key="music"] button').click();
  await page.getByRole('button', { name: guideStrings.lab.text }).click();

  // Copy my tune shows visual target cues for every beat and marks Copy my tune pressed.
  await page.getByRole('button', { name: labStrings.copyTune.text }).click();
  await expect(page.locator('.wk-lab-tune-dot')).toHaveCount(4);
  await expect(page.getByRole('button', { name: labStrings.copyTune.text })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.wk-instruction-text')).toHaveText(labStrings.copyTunePrompt.text);
  await snap(page, 'music-copy-tune-6-8');

  // Switch to Listen and compare: header must match the contrast question and the open tab must be pressed.
  await page.getByRole('button', { name: labStrings.listenCompare.text }).click();
  await expect(page.locator('.wk-lab-contrast')).toBeVisible();
  await expect(page.getByRole('button', { name: labStrings.listenCompare.text })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: labStrings.freePlay.text })).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.wk-instruction-text')).not.toHaveText(labStrings.copyTunePrompt.text);
  await expect(page.locator('.wk-lab-sound-card').first()).toBeVisible();
  const cardHeights = await page
    .locator('.wk-lab-sound-card, .wk-lab-contrast-choice')
    .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().height)));
  for (const h of cardHeights) expect(h).toBeGreaterThanOrEqual(100);
  await snap(page, 'music-listen-compare-6-8');
  await expectAccessible(page);

  // Phone viewport check.
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('.wk-lab-contrast')).toBeVisible();
  await snap(page, 'music-listen-compare-phone');
});

test('Paint Studio offers real paint mixing, prediction, and warm/cool sorting for ages 3-5 and 6-8', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openAs(page, 'band-3-5', PAINT_STUDIO_PATH);
  await expect(page.locator('.wk-paint-screen[data-ready="true"]')).toBeVisible();

  await page.getByRole('button', { name: mixStrings.mixPaints.text }).click();
  await expect(page.locator('[data-mix-tab="mix"]')).toBeVisible();
  await snap(page, 'paint-mix-predict-3-5');
  await expectAccessible(page);

  // Free mix: blue + yellow = green (real paint mixing, not screen light).
  await page.getByRole('button', { name: mixStrings.freeMixMode.text }).click();
  await expect(page.locator('[data-free-mix-result="green"]')).toBeVisible();
  // Verify every swatch meets band-3-5 target size (72px), no two swatches overlap, and content is centered.
  const mixLayout = await page.evaluate(() => {
    const panel = document.querySelector('.wk-paint-panel');
    const stage = document.querySelector('.wk-paint-mix-stage');
    const swatches = [...document.querySelectorAll('.wk-paint-mix-swatches .wk-paint-swatch')].map((el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
    });
    let overlaps = 0;
    for (let i = 0; i < swatches.length; i += 1) {
      for (let j = i + 1; j < swatches.length; j += 1) {
        const a = swatches[i];
        const b = swatches[j];
        if (!a || !b) continue;
        if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) overlaps += 1;
      }
    }
    const p = panel?.getBoundingClientRect();
    const s = stage?.getBoundingClientRect();
    const centerDelta = p && s ? Math.abs(s.left + s.width / 2 - (p.left + p.width / 2)) : 999;
    return {
      count: swatches.length,
      minSize: Math.min(...swatches.map((sw) => Math.min(sw.width, sw.height))),
      overlaps,
      centerDelta,
    };
  });
  expect(mixLayout.count).toBe(10);
  expect(mixLayout.minSize).toBeGreaterThanOrEqual(71);
  expect(mixLayout.overlaps).toBe(0);
  expect(mixLayout.centerDelta).toBeLessThan(12);
  await page.locator('[data-first-paint="red"]').click();
  await expect(page.locator('[data-free-mix-result="orange"]')).toBeVisible();
  await snap(page, 'paint-mix-free-3-5');

  // Warm and cool sort.
  await page.getByRole('button', { name: mixStrings.warmCoolTab.text }).click();
  await expect(page.locator('[data-bucket="warm"]')).toBeVisible();
  await expect(page.locator('[data-bucket="cool"]')).toBeVisible();
  await snap(page, 'paint-warm-cool-3-5');

  // Sort all 6 colors cleanly.
  const deck = buildWarmCoolDeck(18);
  for (let i = 0; i < deck.length; i += 1) {
    const colorId = await page.locator('.wk-paint-sort-card').getAttribute('data-sort-color');
    const isWarm = colorId === 'red' || colorId === 'orange' || colorId === 'yellow';
    await page.locator(`[data-bucket="${isWarm ? 'warm' : 'cool'}"]`).click();
  }
  await expect(page.locator('[data-warm-cool-done="true"]')).toBeVisible();

  // Apply mixed color to brush in band-6-8.
  await openAs(page, 'band-6-8', PAINT_STUDIO_PATH);
  await page.getByRole('button', { name: mixStrings.mixPaints.text }).click();
  await page.getByRole('button', { name: mixStrings.freeMixMode.text }).click();
  await page.getByRole('button', { name: mixStrings.paintWithColor.text }).click();
  await expect(page.locator('[data-mix-tab]')).toHaveCount(0);
  expect(PAINT_SWATCHES.green.name.text).toBe('green');
});

test('Gallery lets a child look closely at their own painting and answer a spoken prompt', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openAs(page, 'band-6-8', PAINT_STUDIO_PATH);
  await expect(page.locator('.wk-paint-screen[data-ready="true"]')).toBeVisible();

  // Paint a quick stroke so the gallery has a real picture.
  const canvas = page.locator('.wk-paint-frame');
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  if (box) {
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.4);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.5);
    await page.mouse.up();
  }

  await page.getByRole('button', { name: 'My pictures' }).click();
  await expect(page.locator('.wk-paint-gallery')).toBeVisible();
  await page.getByRole('button', { name: lookStrings.buttonLabel.text }).first().click();

  await expect(page.locator('[data-look-prompt="see-first"]')).toBeVisible();
  await snap(page, 'gallery-look-closely-6-8');
  await expectAccessible(page);

  await page.locator('[data-look-option="colors"]').click();
  await expect(page.locator('[data-look-reply="colors"]')).toBeVisible();
  await page.getByRole('button', { name: lookStrings.nextQuestion.text }).click();
  await expect(page.locator('[data-look-prompt="change-one"]')).toBeVisible();
});

test('Sticker scenes and Robot drawings can become book pages directly without Paint Studio', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });

  // Seed a saved robot drawing for band-6-8 so Make a book can pick it straight from the Robot tab.
  const robotWork = {
    ...emptyRobotWork(),
    programs: {
      [freeKey('band-6-8')]: {
        blocks: [
          { id: 'b1', kind: 'move', direction: 'right' },
          { id: 'b2', kind: 'move', direction: 'right' },
          { id: 'b3', kind: 'move', direction: 'up' },
        ],
        definitions: [],
      },
    },
  };
  const robotDocName = documentNames.activity(FIXTURE_PROFILE.id, 'robot-free-draw');
  const robotDoc = JSON.stringify({ version: 1, state: robotWork });

  // 1. Create a sticker scene and send it straight to a book page via "Put in a book".
  await openAs(page, 'band-6-8', PAINT_STICKERS_PATH, { [robotDocName]: robotDoc });
  await expect(page.locator('.wk-sticker-screen[data-ready="true"]')).toBeVisible();
  await page.getByRole('button', { name: stickerStrings.stickers.text }).click();
  await page.getByRole('button', { name: 'fox', exact: true }).click();
  await expect(page.locator('.wk-sticker-item')).toHaveCount(1);

  await page.getByRole('button', { name: bookSceneStrings.putInBook.text }).click();
  await expect(page.locator('.wk-book-screen[data-ready="true"]')).toBeVisible();
  await expect(page.locator('.wk-book-picture-slot > img')).toBeVisible();
  await snap(page, 'scene-as-book-page-6-8');
  await expectAccessible(page);

  // 2. Add a second page and pull the saved robot drawing straight onto it from the picker's Robot tab.
  await page.getByRole('button', { name: bookStrings.addPage.text }).click();
  await page.locator('.wk-book-picture-slot .wk-book-pick-empty').click();
  await page.getByRole('button', { name: bookSceneStrings.robotTab.text }).click();
  await expect(page.locator('.wk-book-robot-preview')).toBeVisible();
  await snap(page, 'robot-drawing-in-book-picker-6-8');
  await page.getByRole('button', { name: bookSceneStrings.addRobotDrawing.text }).click();
  await expect(page.locator('.wk-book-picture-slot > img')).toBeVisible();

  // 3. Also check Sticker scenes tab inside Make a book's picker finds the saved scene.
  await page.getByRole('button', { name: bookStrings.addPage.text }).click();
  await page.locator('.wk-book-picture-slot .wk-book-pick-empty').click();
  await page.getByRole('button', { name: bookSceneStrings.scenesTab.text }).click();
  await expect(page.locator('[data-scene-choice]').first()).toBeVisible();
  await page.locator('[data-scene-choice]').first().click();
  await expect(page.locator('.wk-book-picture-slot > img')).toBeVisible();

  // Verify route stayed on Make a book (never routed through Paint Studio).
  expect(await page.evaluate(() => location.hash)).toContain(`#${PAINT_BOOK_PATH}`);
});

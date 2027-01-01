import { readdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type CDPSession, type Locator, type Page } from '@playwright/test';
import type { Band } from '../../src/core/bands.ts';
import { documentNames } from '../../src/core/platform/names.ts';
import { MAX_PROFILE_NAME_LENGTH, progressDocument, type Settings } from '../../src/core/storage/schemas.ts';
import type { Locale } from '../../src/core/strings/locale.ts';
import { call, waitForBridge } from '../bridge/contract.ts';
import { savedProfiles } from '../shell/shellSupport.ts';
import { goToActivity } from '../support/activity.ts';
import { FIXTURE_PROFILE } from '../support/launchApp.ts';
import { midWordBreaks } from '../support/phoneLayout.ts';
import { databaseWith, DEVICES, openTouchApp } from '../support/touchApp.ts';

/**
 * Computer skills in the browser build: every activity fits its stage on tablets, phones, and
 * small windows at the largest text, and a finger, or a mouse with a keyboard, can play.
 */

const ACTIVITIES: Readonly<Record<string, Band>> = {
  'any-key-party': 'band-3-5',
  'arrow-key-maze': 'band-3-5',
  'big-letters': 'band-6-8',
  'catch-the-fireflies': 'band-3-5',
  'climb-the-tall-tree': 'band-6-8',
  'find-the-key': 'band-3-5',
  'fix-the-sentence': 'band-6-8',
  'follow-the-trail': 'band-3-5',
  'home-row-bridge': 'band-6-8',
  'knock-knock': 'band-6-8',
  'number-row': 'band-3-5',
  'pack-the-picnic': 'band-3-5',
  'pop-the-seed-pods': 'band-3-5',
  'press-and-hold': 'band-3-5',
  'put-the-cursor-there': 'band-6-8',
  'shell-buttons': 'band-3-5',
  'shortcut-workshop': 'band-9-12',
  'sliders-and-dials': 'band-6-8',
  'space-and-enter': 'band-3-5',
  'trackpad-moves': 'band-6-8',
  'two-buttons': 'band-6-8',
  'type-the-word': 'band-6-8',
  'type-your-name': 'band-3-5',
  'typing-course': 'band-9-12',
  'wake-the-meadow': 'band-3-5',
  'zoom-explorer': 'band-6-8',
};

const LARGEST: Partial<Settings> = { textSize: 'larger', letterSpacing: 'wider' };

/** Loads the app as a ready child in `band`. */
async function start(page: Page, band: Band, settings: Partial<Settings> = {}, language: Locale = 'en'): Promise<void> {
  await page.goto('/?wkc-test=1');
  await waitForBridge(page);
  const profile = { ...FIXTURE_PROFILE, band };
  for (const [name, text] of Object.entries(savedProfiles([profile], profile.id, settings, language))) {
    expect(await call(page, 'documents.write', name, text)).toMatchObject({ ok: true });
  }
  await page.reload();
}

async function open(page: Page, id: string): Promise<Locator> {
  await goToActivity(page, id);
  const steps = page.locator('[data-step]');
  if ((await steps.count()) > 0) await steps.first().click();
  const stage = page.locator(`[data-activity="${id}"] .wk-activity-stage`);
  await expect(stage.locator(':scope > :not(.wk-visually-hidden)').first()).toBeVisible();
  return stage;
}

/** Elements that stick out of the stage, outside anything that scrolls or clips on purpose. */
function spills(stage: Locator): Promise<string[]> {
  return stage.evaluate((root) => {
    const box = root.getBoundingClientRect();
    const clipped = (element: Element): boolean => {
      for (let parent = element.parentElement; parent !== null && parent !== root; parent = parent.parentElement) {
        if (getComputedStyle(parent).overflowY !== 'visible') return true;
      }
      return false;
    };
    const out = [...root.querySelectorAll('*')].flatMap((element) => {
      if (element.closest('svg') !== null && element.tagName.toLowerCase() !== 'svg') return [];
      if (element.closest('.wk-visually-hidden, .meadow-halo') !== null) return [];
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0 || clipped(element)) return [];
      const bottom = Math.min(box.bottom, window.innerHeight);
      const over = Math.max(rect.bottom - bottom, box.top - rect.top, rect.right - box.right, box.left - rect.left);
      return over > 3
        ? [`${element.tagName} ${element.getAttribute('class') ?? ''} by ${String(Math.round(over))}`]
        : [];
    });
    const page = document.documentElement;
    if (page.scrollHeight > window.innerHeight + 2 || page.scrollWidth > window.innerWidth + 2)
      out.push('page scrolls');
    return out;
  });
}

test('every computer activity is listed here', () => {
  const folders = readdirSync(path.resolve('src/features/computer-skills/activities'));
  expect(Object.keys(ACTIVITIES).toSorted()).toEqual(folders.toSorted());
});

const SCREENS = [
  { name: 'an iPad', width: 1180, height: 820, touch: true, settings: {} },
  { name: 'a phone on its side', width: 844, height: 390, touch: true, settings: {} },
  { name: 'a 1366 by 768 laptop', width: 1366, height: 768, touch: false, settings: {} },
  { name: 'a 1280 by 720 window at the largest text', width: 1280, height: 720, touch: false, settings: LARGEST },
  { name: 'a 1024 by 640 window at the largest text', width: 1024, height: 640, touch: false, settings: LARGEST },
] as const;

for (const screen of SCREENS) {
  test.describe(screen.name, () => {
    test.use({
      viewport: { width: screen.width, height: screen.height },
      hasTouch: screen.touch,
      isMobile: screen.touch,
    });

    test('fits every computer activity', async ({ page }) => {
      test.slow();
      for (const band of ['band-3-5', 'band-6-8', 'band-9-12'] as const) {
        await start(page, band, screen.settings);
        for (const [id, its] of Object.entries(ACTIVITIES)) {
          if (its !== band) continue;
          const stage = await open(page, id);
          await expect.poll(() => spills(stage), { message: id }).toEqual([]);
        }
      }
    });
  });
}

/** Real touch events, which Playwright's own touch screen only offers as a tap. */
async function fingers(page: Page): Promise<CDPSession> {
  return page.context().newCDPSession(page);
}

async function center(locator: Locator): Promise<{ x: number; y: number }> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error('Not on screen.');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test.describe('with only a finger', () => {
  test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true });

  test('finds keys by tapping the screen keyboard', async ({ page }) => {
    await start(page, 'band-3-5');
    const stage = await open(page, 'find-the-key');
    const board = stage.locator('.findkey-stage');
    for (let found = 0; found < 2; found += 1) {
      // The next round may ask for the same letter, so watch for the find, not for a new letter.
      await expect(board).toHaveAttribute('data-found', 'false');
      const letter = (await stage.locator('.findkey-upper').textContent()) ?? '';
      await stage.locator(`.screen-key[data-key="Key${letter}"]`).tap();
      await expect(board).toHaveAttribute('data-found', 'true');
    }
  });

  test('feels F and J on the screen keyboard in home-row bridge', async ({ page }) => {
    await start(page, 'band-6-8');
    const stage = await open(page, 'home-row-bridge');
    const board = stage.locator('.hrb-stage');
    await expect(board).toHaveAttribute('data-phase', 'rest');
    await stage.locator('.screen-key[data-key="KeyF"]').tap();
    await expect(stage.locator('[data-key-check="f"]')).toHaveAttribute('data-checked', 'true');
    await stage.locator('.screen-key[data-key="KeyJ"]').tap();
    await expect(board).toHaveAttribute('data-phase', 'type');
  });

  test('sends things to both boxes with a tap and with touch and hold', async ({ page }) => {
    await start(page, 'band-6-8');
    const stage = await open(page, 'two-buttons');
    const cdp = await fingers(page);
    const board = stage.locator('.buttons-board');
    const card = stage.locator('.buttons-card');
    const sent = new Set<string>();
    for (let sorted = 0; sorted < 4; sorted += 1) {
      await expect(board).toHaveAttribute('data-sorted', String(sorted));
      const want = (await card.getAttribute('data-button')) ?? '';
      sent.add(want);
      const point = await center(card);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      // Held past the touch and hold time for the right box, lifted at once for the left.
      if (want === 'right') await expect(board).toHaveAttribute('data-sorted', String(sorted + 1));
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      // Past the double-tap guard.
      await page.waitForTimeout(400);
    }
    expect(sent).toContain('left');
  });

  test('zooms the picture, not the page, when two fingers spread', async ({ page }) => {
    await start(page, 'band-6-8');
    const stage = await open(page, 'zoom-explorer');
    const cdp = await fingers(page);
    const { x, y } = await center(stage.locator('.zoom-viewport'));
    const apart = (distance: number) => [
      { x: x - distance, y, id: 1 },
      { x: x + distance, y, id: 2 },
    ];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: apart(50) });
    for (let distance = 60; distance <= 140; distance += 10) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: apart(distance) });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(stage.locator('.zoom-stage')).not.toHaveAttribute('data-zoom-step', '0');
    expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1);
  });

  test('swipes to scroll the hidden scene', async ({ page }) => {
    await start(page, 'band-6-8');
    const stage = await open(page, 'trackpad-moves');
    const cdp = await fingers(page);
    const scene = stage.locator('.trackpad-window');
    const arrow = stage.locator('.trackpad-edge-arrow');
    const heading = await arrow.getAttribute('data-direction');
    const { x, y } = await center(scene);
    const place = () => scene.evaluate((element) => `${String(element.scrollLeft)},${String(element.scrollTop)}`);
    const before = await place();
    // The finger goes against the way the arrow points.
    const across = heading === 'right' ? -300 : heading === 'left' ? 300 : 0;
    const down = heading === 'down' ? -300 : heading === 'up' ? 300 : 0;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let step = 1; step <= 10; step += 1) {
      const point = { x: x + (across * step) / 10, y: y + (down * step) / 10 };
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(place).not.toBe(before);
  });
});

test.describe('with a mouse and keyboard at 1366 by 768', () => {
  test.use({ viewport: { width: 1366, height: 768 } });

  test('finds keys on the real keyboard, with no screen keys', async ({ page }) => {
    await start(page, 'band-3-5');
    const stage = await open(page, 'find-the-key');
    await expect(stage.locator('.screen-keys')).toHaveCount(0);
    const board = stage.locator('.findkey-stage');
    await expect(board).toHaveAttribute('data-found', 'false');
    const letter = (await stage.locator('.findkey-upper').textContent()) ?? '';
    await page.keyboard.press(letter.toLowerCase());
    // The next round may ask for the same letter, so watch for the find, not for a new letter.
    await expect(board).toHaveAttribute('data-found', 'true');
  });

  test('sends things to both boxes with the two mouse buttons', async ({ page }) => {
    await start(page, 'band-6-8');
    const stage = await open(page, 'two-buttons');
    const board = stage.locator('.buttons-board');
    const card = stage.locator('.buttons-card');
    for (let sorted = 0; sorted < 3; sorted += 1) {
      await expect(board).toHaveAttribute('data-sorted', String(sorted));
      await card.click({ button: (await card.getAttribute('data-button')) === 'right' ? 'right' : 'left' });
    }
    await expect(board).toHaveAttribute('data-sorted', '3');
  });
});

/** Pairs a font may draw as one joined shape. */
const JOINED_PAIRS = ['ff', 'fi', 'fl', 'tt'];

test('letters are never joined, so each one a child types or a mark points at stands alone', async ({ page }) => {
  await start(page, 'band-9-12');
  await goToActivity(page, 'fix-the-sentence');
  for (const selector of ['.fix-input', '.fix-backdrop', '.wk-activity-stage']) {
    await expect(page.locator(selector)).toHaveCSS('font-variant-ligatures', 'none');
  }
  // A letter keeps its own width inside every pair the font could join.
  const widths = await page.locator('.fix-backdrop').evaluate((backdrop, pairs) => {
    const kept = backdrop.innerHTML;
    const measured = pairs.map((pair) => {
      const mark = document.createElement('mark');
      mark.textContent = pair.slice(1);
      backdrop.replaceChildren(pair.slice(0, 1), mark);
      return mark.getBoundingClientRect().width;
    });
    backdrop.innerHTML = kept;
    return measured;
  }, JOINED_PAIRS);
  for (const width of widths) expect(width).toBeGreaterThan(4);
});

const SIGN_SAFE_BOXES = {
  'door-sign': { left: 46, right: 374, top: 72, bottom: 164 },
  flag: { left: 58, right: 342, top: 34, bottom: 138 },
  boat: { left: 78, right: 342, top: 106, bottom: 164 },
} as const;

const SIGN_VIEWPORTS = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'ipad', width: 1180, height: 820 },
  { name: 'ipad-portrait', width: 820, height: 1180 },
  { name: 'iphone', width: 667, height: 375 },
] as const;

test('fits the longest allowed name on every type-your-name sign at every size', async ({ page }) => {
  const longest = 'W'.repeat(MAX_PROFILE_NAME_LENGTH);
  await page.goto('/?wkc-test=1');
  await waitForBridge(page);
  const profile = { ...FIXTURE_PROFILE, band: 'band-3-5' as const, name: longest };
  for (const [name, text] of Object.entries(savedProfiles([profile], profile.id))) {
    expect(await call(page, 'documents.write', name, text)).toMatchObject({ ok: true });
  }
  await page.reload();
  await goToActivity(page, 'type-your-name');

  for (const showcase of ['door-sign', 'flag', 'boat'] as const) {
    await expect(page.locator('.tyn-stage')).toHaveAttribute('data-showcase', showcase);
    await expect(page.locator('.tyn-stage')).toHaveAttribute('data-done', 'false');
    await page.keyboard.type(longest.toLowerCase());
    await expect(page.locator('.tyn-stage')).toHaveAttribute('data-done', 'true');
    await expect(page.locator(`.tyn-showcase[data-showcase="${showcase}"]`)).toBeVisible();

    const safe = SIGN_SAFE_BOXES[showcase];
    for (const vp of SIGN_VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await expect
        .poll(async () => {
          const box = await page.locator(`.tyn-showcase[data-showcase="${showcase}"] svg text`).evaluate((node) => {
            if (!(node instanceof SVGGraphicsElement)) throw new Error('The sign has no text');
            const rect = node.getBBox();
            return { left: rect.x, right: rect.x + rect.width, top: rect.y, bottom: rect.y + rect.height };
          });
          return box.left >= safe.left && box.right <= safe.right && box.top >= safe.top && box.bottom <= safe.bottom;
        }, `${showcase} at ${vp.name}`)
        .toBe(true);
    }
    // Wait for the next round (or finish after the 3rd sign).
    if (showcase !== 'boat') {
      await expect(page.locator('.tyn-stage')).toHaveAttribute('data-done', 'false', { timeout: 5000 });
    }
  }
});

const SPANISH_CS_SCREENS = [
  { name: 'fitted phone', touch: true, use: { ...DEVICES['iPhone landscape'], hasTouch: true, isMobile: true } },
  { name: 'iPad', touch: false, use: { width: 1180, height: 820 } },
  { name: '1024x640', touch: false, use: { width: 1024, height: 640 } },
  { name: '1920x1080', touch: false, use: { width: 1920, height: 1080 } },
] as const;

test.describe('Spanish computer activities', () => {
  test.describe.configure({ mode: 'parallel' });

  for (const screen of SPANISH_CS_SCREENS) {
    test.describe(screen.name, () => {
      if (screen.touch) test.use(screen.use);
      else test.use({ viewport: screen.use });

      for (const mode of [
        { name: 'plain', settings: {} as Partial<Settings> },
        { name: 'captions and larger wider text', settings: { captions: true, ...LARGEST } as Partial<Settings> },
      ] as const) {
        test(`fits every computer activity in Spanish (${mode.name})`, async ({ context, page }) => {
          test.setTimeout(120_000);
          const failures: Record<string, string[]> = {};
          for (const band of ['band-3-5', 'band-6-8', 'band-9-12'] as const) {
            if (screen.touch) {
              const profile = { ...FIXTURE_PROFILE, band };
              const saved = databaseWith({
                ...savedProfiles([profile], profile.id, mode.settings, 'es'),
                [documentNames.progress(profile.id)]: JSON.stringify(progressDocument.defaults()),
              });
              await openTouchApp(context, page, saved, '?wkc-test&wkc-seed=7');
              await page.locator('.wk-home').waitFor();
            } else {
              await start(page, band, mode.settings, 'es');
            }
            for (const [id, its] of Object.entries(ACTIVITIES)) {
              if (its !== band) continue;
              const stage = await open(page, id);
              const found = [
                ...(await spills(stage)),
                ...(await midWordBreaks(page, '.wk-activity-stage button, .wk-activity-stage label')).map(
                  (word) => `mid-word break: ${word}`,
                ),
              ];
              if (found.length > 0) failures[id] = found;
            }
          }
          expect(failures).toEqual({});
        });
      }
    });
  }
});

import { expect, test, type Page } from '@playwright/test';
import { PAINT_STUDIO_PATH } from '../../src/features/paint-studio/paths.ts';
import { strings } from '../../src/features/paint-studio/strings.ts';
import { call, waitForBridge } from '../bridge/contract.ts';
import { openRoute } from '../paint/studioSupport.ts';
import type { Band, VisualBand } from '../../src/core/bands.ts';
import { homeMap, savedProfiles } from '../shell/shellSupport.ts';
import { FIXTURE_PROFILE } from '../support/launchApp.ts';

/** The screens the studio has to fit: the smallest desktop window, and a phone either way up. */
const SCREENS = {
  'smallest desktop window': { width: 1024, height: 640 },
  'phone held sideways': { width: 844, height: 390 },
  'phone held upright': { width: 390, height: 844 },
} as const;

async function openStudioAs(page: Page, band: Band) {
  const profile = { ...FIXTURE_PROFILE, band };
  await page.goto('/?wkc-test=1');
  await waitForBridge(page);
  for (const [name, text] of Object.entries(savedProfiles([profile], profile.id))) {
    expect(await call(page, 'documents.write', name, text)).toMatchObject({ ok: true });
  }
  await page.reload();
  await expect(homeMap(page)).toBeVisible();
  await openRoute(page, `#${PAINT_STUDIO_PATH}`);
}

for (const [screen, viewport] of Object.entries(SCREENS)) {
  for (const band of ['band-3-5', 'band-9-12'] as const) {
    test(`${screen}, ${band}: the paper keeps its room and every color can be reached`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await openStudioAs(page, band);

      const paper = page.locator('.wk-paint-window');
      await expect(paper).toBeInViewport({ ratio: 1 });
      expect((await paper.boundingBox())?.width).toBeGreaterThan(180);

      const colors = page.getByRole('group', { name: strings.colors.text });
      await expect(colors).toBeInViewport({ ratio: 1 });
      // Only a person's own scrolling counts: scripts can also scroll what a child cannot.
      const last = colors.getByRole('button').last();
      await colors.hover();
      await page.mouse.wheel(2000, 2000);
      await expect(last).toBeInViewport({ ratio: 1 });

      // Where the options keep to one scrolling line, zoom may be at its far end.
      await page.locator('.wk-paint-options').hover();
      await page.mouse.wheel(2000, 0);
      await expect(page.getByRole('button', { name: strings.zoomIn.text })).toBeInViewport({ ratio: 1 });
    });
  }
}

for (const band of ['band-6-8', 'band-9-12'] as const) {
  test(`a phone held sideways, ${band}: every tool shows at once, beside a paper that keeps its room`, async ({
    page,
  }) => {
    await page.setViewportSize(SCREENS['phone held sideways']);
    await openStudioAs(page, band);
    const tools = page.getByRole('toolbar', { name: strings.tools.text }).getByRole('button');
    await expect(tools).toHaveCount(8);
    for (const tool of await tools.all()) await expect(tool).toBeInViewport({ ratio: 1 });
    expect((await page.locator('.wk-paint-window').boundingBox())?.width).toBeGreaterThan(270);
  });
}

const TOP_BAR_CASES = [
  { name: 'compact phone 667x375', viewport: { width: 667, height: 375 }, safeSide: 0, expectInBar: false },
  {
    name: 'landscape phone 844x390 with safe areas',
    viewport: { width: 844, height: 390 },
    safeSide: 47,
    expectInBar: false,
  },
  { name: 'iPad 1024x768', viewport: { width: 1024, height: 768 }, safeSide: 0, expectInBar: true },
] as const;

const BAND_MIN_TARGET: Readonly<Record<VisualBand, number>> = {
  'band-3-5': 72,
  'band-6-8': 56,
  'band-9-12': 44,
};

for (const { name, viewport, safeSide, expectInBar } of TOP_BAR_CASES) {
  for (const band of ['band-3-5', 'band-6-8', 'band-9-12'] as const) {
    test(`top bar fits with no overlap or clipping at ${name}, ${band}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await openStudioAs(page, band);
      if (safeSide > 0) {
        await page.evaluate((side) => {
          const bar = document.querySelector<HTMLElement>('.wk-paint-screen .wk-screen-bar');
          if (bar !== null) bar.style.paddingInline = `${side}px`;
        }, safeSide);
      }
      const layout = await page.evaluate((minSize) => {
        const vw = window.innerWidth;
        const buttons = [...document.querySelectorAll<HTMLButtonElement>('.wk-screen-bar button')].filter((b) => {
          const style = getComputedStyle(b);
          return style.display !== 'none' && style.visibility !== 'hidden';
        });
        const boxes = buttons.map((b) => {
          const r = b.getBoundingClientRect();
          return {
            label: b.getAttribute('aria-label') ?? b.textContent ?? '',
            left: r.left,
            right: r.right,
            top: r.top,
            bottom: r.bottom,
            width: r.width,
            height: r.height,
          };
        });
        const clipped = boxes
          .filter((b) => b.left < -0.5 || b.right > vw + 0.5)
          .map((b) => `${b.label} (${b.left.toFixed(1)}..${b.right.toFixed(1)} vs ${vw})`);
        const tooSmall = boxes
          .filter((b) => b.width < minSize - 0.5 || b.height < minSize - 0.5)
          .map((b) => `${b.label} (${b.width.toFixed(1)}x${b.height.toFixed(1)} < ${minSize})`);
        const overlaps: string[] = [];
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i];
            const c = boxes[j];
            if (a === undefined || c === undefined) continue;
            if (a.left < c.right - 0.5 && a.right > c.left + 0.5 && a.top < c.bottom - 0.5 && a.bottom > c.top + 0.5) {
              overlaps.push(`${a.label} x ${c.label}`);
            }
          }
        }
        return { clipped, tooSmall, overlaps };
      }, BAND_MIN_TARGET[band]);
      expect(layout.clipped, 'clipped buttons').toEqual([]);
      expect(layout.tooSmall, 'undersized targets').toEqual([]);
      expect(layout.overlaps, 'overlapping buttons').toEqual([]);

      // Ideas must remain reachable on every device.
      if (expectInBar) {
        await expect(page.locator('.wk-screen-bar').getByRole('button', { name: 'Ideas' })).toBeVisible();
        await expect(page.locator('.wk-screen-bar').getByRole('button', { name: 'Moving pictures' })).toBeVisible();
      } else {
        await page.locator('.wk-screen-bar').getByRole('button', { name: strings.coloringPages.text }).click();
        await expect(
          page.getByRole('dialog', { name: strings.coloringPages.text }).getByRole('button', { name: 'Ideas' }),
        ).toBeVisible();
        await expect(
          page
            .getByRole('dialog', { name: strings.coloringPages.text })
            .getByRole('button', { name: strings.newPicture.text }),
        ).toBeVisible();
        await expect(
          page
            .getByRole('dialog', { name: strings.coloringPages.text })
            .getByRole('button', { name: 'Moving pictures' }),
        ).toBeVisible();
      }
    });
  }
}

for (const viewport of [
  { width: 667, height: 375 },
  { width: 844, height: 390 },
] as const) {
  test(`band-3-5 at ${viewport.width}x${viewport.height}: all four brush tips and three sizes are reachable`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openStudioAs(page, 'band-3-5');
    for (const label of ['Round', 'Crayon', 'Dots', 'Rainbow', 'Small', 'Medium', 'Big']) {
      const button = page.locator('.wk-paint-options').getByRole('button', { name: label, exact: true });
      await button.scrollIntoViewIfNeeded();
      await expect(button).toBeInViewport({ ratio: 0.99 });
      const box = await button.boundingBox();
      const zoomBox = await page.locator('.wk-paint-zoom').boundingBox();
      if (box !== null && zoomBox !== null) {
        const overlapsZoom =
          box.x < zoomBox.x + zoomBox.width - 1 &&
          box.x + box.width > zoomBox.x + 1 &&
          box.y < zoomBox.y + zoomBox.height - 1 &&
          box.y + box.height > zoomBox.y + 1;
        expect(overlapsZoom, `${label} overlaps zoom controls`).toBe(false);
      }
    }
  });
}

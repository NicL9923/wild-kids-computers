import { expect, test, type Page } from '@playwright/test';
import type { Band, VisualBand } from '../../src/core/bands.ts';
import { PAINT_MOVING_PICTURES_PATH, PAINT_STUDIO_PATH } from '../../src/features/paint-studio/paths.ts';
import { strings } from '../../src/features/paint-studio/moving/strings.ts';
import { strings as paintStrings } from '../../src/features/paint-studio/strings.ts';
import { call, waitForBridge } from '../bridge/contract.ts';
import { openRoute } from '../paint/studioSupport.ts';
import { homeMap, savedProfiles } from '../shell/shellSupport.ts';
import { FIXTURE_PROFILE } from '../support/launchApp.ts';

async function openMovingAs(page: Page, band: Band, reducedMotion: 'system' | 'on' | 'off' = 'off') {
  const profile = { ...FIXTURE_PROFILE, band };
  await page.goto('/?wkc-test=1');
  await waitForBridge(page);
  for (const [name, text] of Object.entries(savedProfiles([profile], profile.id))) {
    expect(await call(page, 'documents.write', name, text)).toMatchObject({ ok: true });
  }
  if (reducedMotion !== 'system') {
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
          textSize: 'standard',
          letterSpacing: 'standard',
          reducedMotion,
          sessionLengthMinutes: null,
          outputNeedsParentGate: true,
          captions: false,
          highContrast: false,
          pointerSize: 'normal',
          ignoreExtraClicks: false,
          hiddenActivities: [],
          shownActivities: [],
        }),
      ),
    ).toMatchObject({ ok: true });
  }
  await page.reload();
  await expect(homeMap(page)).toBeVisible();
  await openRoute(page, `#${PAINT_MOVING_PICTURES_PATH}`);
  await expect(page.locator('.wk-moving-screen[data-ready="true"]')).toBeVisible();
}

const BAND_MIN_TARGET: Readonly<Record<VisualBand, number>> = {
  'band-3-5': 72,
  'band-6-8': 56,
  'band-9-12': 44,
};

for (const viewport of [
  { name: 'desktop 1280x800', width: 1280, height: 800 },
  { name: 'iPad 1024x768', width: 1024, height: 768 },
  { name: 'landscape phone 844x390', width: 844, height: 390 },
  { name: 'compact phone 667x375', width: 667, height: 375 },
] as const) {
  for (const band of ['band-3-5', 'band-6-8', 'band-9-12'] as const) {
    test(`top bar fits with no overlap or clipping at ${viewport.name}, ${band}`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await openMovingAs(page, band);
      const layout = await page.evaluate((minSize) => {
        const vw = window.innerWidth;
        const buttons = [...document.querySelectorAll<HTMLButtonElement>('.wk-screen-bar button')];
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
      expect(layout.clipped, 'clipped top-bar buttons').toEqual([]);
      expect(layout.tooSmall, 'undersized top-bar buttons').toEqual([]);
      expect(layout.overlaps, 'overlapping top-bar buttons').toEqual([]);
    });
  }
}

for (const viewport of [
  { name: 'landscape phone 844x390', width: 844, height: 390 },
  { name: 'compact phone 667x375', width: 667, height: 375 },
] as const) {
  for (const band of ['band-3-5', 'band-6-8', 'band-9-12'] as const) {
    test(`phone canvas gets half the width and controls stay unclipped at ${viewport.name}, ${band}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await openMovingAs(page, band);

      const checkVisibleControls = async (label: string) => {
        const result = await page.evaluate((minSize) => {
          const vw = window.innerWidth;
          const vh = window.innerHeight;
          const canvas = document.querySelector<HTMLElement>('.wk-moving-stage canvas');
          const canvasRect = canvas?.getBoundingClientRect() ?? null;
          const bar = document.querySelector<HTMLElement>('.wk-moving-bar');
          const barRect = bar?.getBoundingClientRect() ?? null;
          const controls = [
            ...document.querySelectorAll<HTMLButtonElement>(
              '.wk-screen-bar button, .wk-moving-tools button, .wk-moving-colors button, .wk-paint-panel button, .wk-moving-frame-actions button, .wk-moving-strip button, .wk-moving-bar button',
            ),
          ].filter((el) => {
            const style = getComputedStyle(el);
            const r = el.getBoundingClientRect();
            return style.display !== 'none' && style.visibility !== 'hidden' && r.width > 0 && r.height > 0;
          });

          const clipped: string[] = [];
          const tooSmall: string[] = [];
          const coveredByBar: string[] = [];
          for (const el of controls) {
            const r = el.getBoundingClientRect();
            const name = el.getAttribute('aria-label') ?? el.textContent ?? '';
            if (r.left < -0.5 || r.right > vw + 0.5 || r.top < -0.5 || r.bottom > vh + 0.5) {
              clipped.push(
                `${name} (${r.left.toFixed(0)},${r.top.toFixed(0)}..${r.right.toFixed(0)},${r.bottom.toFixed(0)})`,
              );
            }
            // Check scroll-container clipping (for example, tools/colors scrolling under their container bottom).
            let parent = el.parentElement;
            while (parent !== null && parent !== document.body) {
              const ps = getComputedStyle(parent);
              if (
                ps.display !== 'contents' &&
                (ps.overflowY === 'auto' ||
                  ps.overflowY === 'scroll' ||
                  ps.overflowY === 'hidden' ||
                  ps.overflowX === 'auto' ||
                  ps.overflowX === 'scroll' ||
                  ps.overflowX === 'hidden')
              ) {
                const pr = parent.getBoundingClientRect();
                if (r.bottom > pr.bottom + 1 || r.top < pr.top - 1 || r.right > pr.right + 1 || r.left < pr.left - 1) {
                  clipped.push(`${name} clipped by ${parent.className || parent.tagName}`);
                  break;
                }
              }
              parent = parent.parentElement;
            }
            if (r.width < minSize - 0.5 || r.height < minSize - 0.5) {
              tooSmall.push(`${name} (${r.width.toFixed(0)}x${r.height.toFixed(0)} < ${minSize})`);
            }
            if (
              barRect !== null &&
              bar !== null &&
              !bar.contains(el) &&
              r.left < barRect.right - 0.5 &&
              r.right > barRect.left + 0.5 &&
              r.top < barRect.bottom - 0.5 &&
              r.bottom > barRect.top + 0.5
            ) {
              coveredByBar.push(`${name} behind bottom bar`);
            }
          }
          return {
            vw,
            canvasWidth: canvasRect?.width ?? 0,
            clipped,
            tooSmall,
            coveredByBar,
          };
        }, BAND_MIN_TARGET[band]);

        expect(result.clipped, `${label}: clipped controls`).toEqual([]);
        expect(result.tooSmall, `${label}: undersized controls`).toEqual([]);
        expect(result.coveredByBar, `${label}: controls covered by bar`).toEqual([]);
        return result;
      };

      const main = await checkVisibleControls('main view');
      expect(
        main.canvasWidth,
        `canvas width (${main.canvasWidth.toFixed(1)}) must be >= half viewport (${viewport.width / 2})`,
      ).toBeGreaterThanOrEqual(viewport.width / 2 - 0.5);

      // For ages 3 to 5, adding all 4 frames must still leave every frame card visible with no clipping.
      if (band === 'band-3-5') {
        const addBtn = page.getByRole('button', { name: strings.addBlank.text });
        await addBtn.click();
        await addBtn.click();
        await addBtn.click();
        await checkVisibleControls('four frames');
      }

      // If tools or colors live behind a compact picker toggle on phones, verify every entry fits when opened.
      for (const pickerName of ['Tools', 'Colors'] as const) {
        const toggle = page
          .locator('.wk-screen-bar button')
          .filter({ hasText: new RegExp(`^${pickerName}$`) })
          .or(page.locator(`.wk-screen-bar button[aria-label="${pickerName}"]`));
        if ((await toggle.count()) > 0 && (await toggle.first().isVisible())) {
          await toggle.first().click();
          await checkVisibleControls(`${pickerName} picker`);
          await page.getByRole('button', { name: 'Close' }).click();
        }
      }
    });
  }
}

test('shows a faint copy of the previous frame, respects band speed/limits, and steps manually under reduced motion', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openMovingAs(page, 'band-3-5');

  // Youngest band has one speed (no speed selector).
  await expect(page.getByRole('group', { name: strings.speed.text })).toHaveCount(0);

  // Add frames up to the 4-frame cap; faint ghost appears on frame 2+.
  await page.getByRole('button', { name: strings.addBlank.text }).click();
  await expect(page.locator('.wk-moving-ghost')).toBeVisible();
  await page.getByRole('button', { name: strings.addBlank.text }).click();
  await page.getByRole('button', { name: strings.addBlank.text }).click();
  await expect(page.getByRole('button', { name: strings.addBlank.text })).toBeDisabled();

  // Reduced motion: Play shows manual stepping controls instead of auto-advancing.
  await openMovingAs(page, 'band-9-12', 'on');
  await expect(page.getByRole('group', { name: strings.speed.text })).toBeVisible();
  await page.getByRole('button', { name: strings.addBlank.text }).click();
  await page.getByRole('button', { name: strings.play.text }).click();
  await expect(page.getByRole('button', { name: strings.nextPictureStep.text, exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: strings.previousPicture.text, exact: true })).toBeVisible();
  await page.getByRole('button', { name: strings.nextPictureStep.text, exact: true }).click();
  await expect(page.locator('.wk-moving-player-img')).toHaveAttribute('alt', `${strings.frameNumber.text} 2`);
});

test('empty gallery picker offers a button to go paint in the paint studio', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await openMovingAs(page, 'band-6-8');
  await page.getByRole('button', { name: strings.fromGallery.text }).click();
  const goPaint = page.locator('.wk-paint-panel').getByRole('button', { name: paintStrings.title.text });
  await expect(goPaint).toBeVisible();
  await goPaint.click();
  await expect.poll(() => page.evaluate(() => location.hash)).toContain(`#${PAINT_STUDIO_PATH}`);
});

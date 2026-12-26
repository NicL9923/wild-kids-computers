import { expect, test, type Page } from '@playwright/test';
import type { Band } from '../../src/core/bands.ts';
import { PAINT_MOVING_PICTURES_PATH } from '../../src/features/paint-studio/paths.ts';
import { strings } from '../../src/features/paint-studio/moving/strings.ts';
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

const BAND_MIN_TARGET: Readonly<Record<Band, number>> = {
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

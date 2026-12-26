import { expect, test, type Page } from '@playwright/test';
import type { Band } from '../../src/core/bands.ts';
import {
  PAINT_BOOK_PATH,
  PAINT_MOVING_PICTURES_PATH,
  PAINT_STUDIO_PATH,
} from '../../src/features/paint-studio/paths.ts';
import { strings as bookStrings } from '../../src/features/paint-studio/book/strings.ts';
import { strings as movingStrings } from '../../src/features/paint-studio/moving/strings.ts';
import { strings as paintStrings } from '../../src/features/paint-studio/strings.ts';
import { call, waitForBridge } from '../bridge/contract.ts';
import { openRoute } from '../paint/studioSupport.ts';
import { homeMap, savedProfiles } from '../shell/shellSupport.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { FIXTURE_PROFILE } from '../support/launchApp.ts';

async function openAs(
  page: Page,
  route: string,
  band: Band,
  options: {
    textSize?: 'standard' | 'large' | 'larger';
    captions?: boolean;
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

function boxesOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): boolean {
  return (
    a.x < b.x + b.width - 0.5 && a.x + a.width > b.x + 0.5 && a.y < b.y + b.height - 0.5 && a.y + a.height > b.y + 0.5
  );
}

const SIZES = [
  { name: '1280x800', width: 1280, height: 800, isMobile: false, hasTouch: false },
  { name: '1024x768', width: 1024, height: 768, isMobile: false, hasTouch: true },
  { name: '1024x640', width: 1024, height: 640, isMobile: false, hasTouch: false },
  { name: '844x390', width: 844, height: 390, isMobile: true, hasTouch: true },
  { name: '667x375', width: 667, height: 375, isMobile: true, hasTouch: true },
] as const;

for (const size of SIZES) {
  test.describe(`F23 layout checks (${size.name}, captions on)`, () => {
    test.use({
      viewport: { width: size.width, height: size.height },
      isMobile: size.isMobile,
      hasTouch: size.hasTouch,
    });

    for (const band of ['band-6-8', 'band-9-12'] as const) {
      test(`Moving pictures (${band}): overflowing 8-frame strip shows clickable scroll controls reaching frame 8`, async ({
        page,
      }) => {
        await openAs(page, PAINT_MOVING_PICTURES_PATH, band, { captions: true });
        for (let i = 0; i < 7; i++) {
          await page.getByRole('button', { name: movingStrings.addBlank.text }).click();
        }
        const cards = page.locator('.wk-moving-frame-card[data-frame-index]');
        await expect(cards).toHaveCount(8);
        await expectAccessible(page, size.hasTouch ? { except: ['meta-viewport'] } : {});

        const strip = page.locator('.wk-moving-strip');
        const stripBox = await strip.boundingBox();
        const lastBox = await cards.nth(7).boundingBox();
        expect(stripBox).not.toBeNull();
        expect(lastBox).not.toBeNull();

        if (stripBox !== null && lastBox !== null) {
          const overflows =
            lastBox.x + lastBox.width > stripBox.x + stripBox.width + 1 ||
            lastBox.y + lastBox.height > stripBox.y + stripBox.height + 1;
          if (overflows) {
            const backBtn = page.locator('.wk-moving-bar button[data-scroll="back"]');
            const nextBtn = page.locator('.wk-moving-bar button[data-scroll="next"]');
            await expect(backBtn).toBeVisible();
            await expect(nextBtn).toBeVisible();
            const targetMin = await page.evaluate(() => {
              const raw = getComputedStyle(document.documentElement).getPropertyValue('--wk-target-min').trim();
              return Number.parseFloat(raw) || 48;
            });
            const nextBox = await nextBtn.boundingBox();
            expect(nextBox?.width ?? 0).toBeGreaterThanOrEqual(targetMin - 1);
            expect(nextBox?.height ?? 0).toBeGreaterThanOrEqual(targetMin - 1);

            while (await nextBtn.isEnabled()) {
              await nextBtn.click();
            }
            const afterStrip = await strip.boundingBox();
            const afterLast = await cards.nth(7).boundingBox();
            expect(afterStrip).not.toBeNull();
            expect(afterLast).not.toBeNull();
            if (afterStrip !== null && afterLast !== null) {
              expect(afterLast.x + afterLast.width).toBeLessThanOrEqual(afterStrip.x + afterStrip.width + 2);
              expect(afterLast.y + afterLast.height).toBeLessThanOrEqual(afterStrip.y + afterStrip.height + 2);
            }
          }
        }
      });

      test(`Make a book (${band}): page number never covers text and Pick a painting fits inside its slot`, async ({
        page,
      }) => {
        await openAs(page, PAINT_BOOK_PATH, band, { captions: true });
        await page.getByRole('button', { name: bookStrings.addPage.text }).click();

        const slot = page.locator('.wk-book-picture-slot');
        const badge = page.locator('.wk-book-add-badge');
        const label = page.locator('.wk-book-pick-empty .wk-reading-text');
        const caption = page.locator('.wk-caption-line');

        const slotBox = await slot.boundingBox();
        const badgeBox = await badge.boundingBox();
        const labelBox = await label.boundingBox();
        const captionBox = await caption.boundingBox();
        expect(slotBox).not.toBeNull();
        expect(badgeBox).not.toBeNull();
        expect(labelBox).not.toBeNull();

        if (slotBox !== null && badgeBox !== null && labelBox !== null) {
          expect(badgeBox.y).toBeGreaterThanOrEqual(slotBox.y - 1);
          expect(badgeBox.y + badgeBox.height).toBeLessThanOrEqual(slotBox.y + slotBox.height + 1);
          expect(labelBox.y).toBeGreaterThanOrEqual(slotBox.y - 1);
          expect(labelBox.y + labelBox.height).toBeLessThanOrEqual(slotBox.y + slotBox.height + 1);
          if (captionBox !== null) {
            expect(labelBox.y + labelBox.height).toBeLessThanOrEqual(captionBox.y + 1);
          }
        }

        // Page number badge must not overlap the input/textarea or its text.
        const pageNum = page.locator('.wk-book-page-badge');
        const input = page.locator('.wk-book-text-field .wk-input');
        const numBox = await pageNum.boundingBox();
        const inputBox = await input.boundingBox();
        expect(numBox).not.toBeNull();
        expect(inputBox).not.toBeNull();
        if (numBox !== null && inputBox !== null) {
          expect(boxesOverlap(numBox, inputBox), 'page badge overlaps text input').toBe(false);
        }

        // Read mode: page number must not overlap the read text paragraph either.
        await input.fill('Once upon a time');
        await page.getByRole('button', { name: bookStrings.readBook.text }).click();
        const readText = page.locator('.wk-book-read-text');
        const readNumBox = await pageNum.boundingBox();
        const readBox = await readText.boundingBox();
        expect(readNumBox).not.toBeNull();
        expect(readBox).not.toBeNull();
        if (readNumBox !== null && readBox !== null) {
          expect(boxesOverlap(readNumBox, readBox), 'page badge overlaps read text').toBe(false);
        }
      });

      test(`Letters (${band}, larger text): text field fits inside visible scroll track without crossing right arrow`, async ({
        page,
      }) => {
        await openAs(page, PAINT_STUDIO_PATH, band, { textSize: 'larger', captions: true });
        await page.getByRole('button', { name: paintStrings['tool-text'].text }).click();
        await page.locator('.wk-paint-frame').click();
        const input = page.getByRole('textbox', { name: paintStrings.textEntry.text });
        await input.fill('Hello');

        const track = page.locator('.wk-paint-options .wk-paint-scroll-track');
        const trackBox = await track.boundingBox();
        const inputBox = await input.boundingBox();
        expect(trackBox).not.toBeNull();
        expect(inputBox).not.toBeNull();
        if (trackBox !== null && inputBox !== null) {
          expect(inputBox.x).toBeGreaterThanOrEqual(trackBox.x - 1);
          expect(inputBox.x + inputBox.width).toBeLessThanOrEqual(trackBox.x + trackBox.width + 1);
        }

        const nextBtn = page.locator('.wk-paint-options button[data-scroll="next"]');
        if ((await nextBtn.count()) > 0 && (await nextBtn.isVisible())) {
          const nextBox = await nextBtn.boundingBox();
          if (nextBox !== null && inputBox !== null) {
            expect(boxesOverlap(inputBox, nextBox), 'text field overlaps right scroll arrow').toBe(false);
          }
        }
      });
    }
  });
}

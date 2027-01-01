import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { ACTIVITY_PATH, AREA_PATH } from '../../src/activityShell/paths.ts';
import { homeMap, savedProfiles } from '../shell/shellSupport.ts';
import { goTo, openBrowserApp, testQuery } from '../support/browserProfile.ts';
import { expectFittedPage, layoutProblems } from '../support/phoneLayout.ts';
import { SCREENS_DIR } from '../support/screens.ts';
import { databaseWith, DEVICES, openTouchApp } from '../support/touchApp.ts';

const LIFE_PREP_IDS = [
  'read-a-paycheck',
  'a-month-of-money',
  'what-borrowing-costs',
  'a-pretend-tax-form',
  'paths-after-school',
  'compare-two-offers',
  'rent-a-place',
  'run-a-home-for-a-week',
  'what-insurance-does',
  'apply-for-a-first-job',
] as const;

test.describe('Life prep map, desktop, and phone layout', () => {
  test('shows all six places cleanly without overlap on the desktop home map for band-13-17, and five for band-9-12', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openBrowserApp(page, { band: 'band-13-17', seed: 7 });
    await expect(homeMap(page)).toBeVisible();

    const places = homeMap(page).locator('[data-place]');
    await expect(places).toHaveCount(6);
    await expect(homeMap(page).locator('[data-place="life-prep"]')).toBeVisible();

    const boxes = await places.evaluateAll((els) =>
      els.map((el) => {
        const rect = el.getBoundingClientRect();
        return {
          id: el.getAttribute('data-place') ?? '',
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
        };
      }),
    );
    const overlaps: string[] = [];
    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) {
        const a = boxes[i];
        const b = boxes[j];
        if (a === undefined || b === undefined) continue;
        const xOverlap = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const yOverlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (xOverlap > 2 && yOverlap > 2) overlaps.push(`${a.id} overlaps ${b.id}`);
      }
    }

    const outDir = path.join(SCREENS_DIR, 'band-13-17');
    await mkdir(outDir, { recursive: true });
    await page.screenshot({ path: path.join(outDir, 'home-map-six-places.png') });

    expect(overlaps).toEqual([]);

    // Opening Life prep from the map shows all ten activities with the new icons.
    await homeMap(page).locator('[data-place="life-prep"]').click();
    await expect(page.locator(`[data-area="life-prep"]`)).toBeVisible();
    await page.screenshot({ path: path.join(outDir, 'life-prep-area.png') });

    // Confirm younger band never sees life-prep on the map.
    await openBrowserApp(page, { band: 'band-9-12', seed: 7 });
    await expect(homeMap(page).locator('[data-place]')).toHaveCount(5);
    await expect(homeMap(page).locator('[data-place="life-prep"]')).toHaveCount(0);
  });

  test('renders all ten Life prep activities cleanly at 1920x1080 and 1280x800', async ({ page }) => {
    test.setTimeout(120_000);
    for (const [label, size] of [
      ['1920x1080', { width: 1920, height: 1080 }],
      ['1280x800', { width: 1280, height: 800 }],
    ] as const) {
      await page.setViewportSize(size);
      await openBrowserApp(page, { band: 'band-13-17', seed: 7 });
      const outDir = path.join(SCREENS_DIR, 'band-13-17', label);
      await mkdir(outDir, { recursive: true });
      const problems: Record<string, string[]> = {};
      for (const id of LIFE_PREP_IDS) {
        await goTo(page, ACTIVITY_PATH(id), `[data-activity="${id}"] .lp-stage`);
        await page.screenshot({ path: path.join(outDir, `${id}.png`) });
        const wrong = await layoutProblems(page);
        if (wrong.length > 0) problems[id] = wrong;
      }
      expect(problems, label).toEqual({});
    }
  });

  test.describe('fitted iPhone landscape', () => {
    test.use({ ...DEVICES['iPhone landscape'], hasTouch: true, isMobile: true });

    test('fits all ten Life prep activities cleanly on a fitted iPhone screen', async ({ context, page }) => {
      test.setTimeout(120_000);
      const profile = { id: 'e2e-teen', avatarId: 'fox', colorId: 'sky', band: 'band-13-17' } as const;
      const saved = databaseWith(savedProfiles([profile], profile.id));
      await openTouchApp(context, page, saved, `?${testQuery({ seed: 7 })}`);
      await expect(homeMap(page)).toBeVisible();
      await expectFittedPage(page);

      const outDir = path.join(SCREENS_DIR, 'band-13-17', 'phone');
      await mkdir(outDir, { recursive: true });

      const problems: Record<string, string[]> = {};
      for (const id of LIFE_PREP_IDS) {
        await goTo(page, ACTIVITY_PATH(id), `[data-activity="${id}"] .lp-stage`);
        await page.screenshot({ path: path.join(outDir, `${id}.png`) });
        const wrong = await layoutProblems(page);
        if (wrong.length > 0) problems[id] = wrong;
      }
      await goTo(page, AREA_PATH('life-prep'), `[data-area="life-prep"]`);
      expect(problems).toEqual({});
    });
  });
});

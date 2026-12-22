import { expect, test, type Page } from '@playwright/test';
import { PAINT_STUDIO_PATH } from '../../src/features/paint-studio/paths.ts';
import { strings } from '../../src/features/paint-studio/strings.ts';
import { call, waitForBridge } from '../bridge/contract.ts';
import { openRoute } from '../paint/studioSupport.ts';
import { homeMap, savedProfiles } from '../shell/shellSupport.ts';
import { FIXTURE_PROFILE } from '../support/launchApp.ts';

/** The screens the studio has to fit: the smallest desktop window, and a phone either way up. */
const SCREENS = {
  'smallest desktop window': { width: 1024, height: 640 },
  'phone held sideways': { width: 844, height: 390 },
  'phone held upright': { width: 390, height: 844 },
} as const;

async function openStudioAs(page: Page, band: 'band-3-5' | 'band-9-12') {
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

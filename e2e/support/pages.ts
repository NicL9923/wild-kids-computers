import type { Locator, Page } from '@playwright/test';

/** Helpers for the grids of tiles that page instead of scrolling: area screens and step pickers. */

/** A tile's cell on the page the grid shows now, which need not be the first page. */
export const ON_PAGE = '.wk-pages-list > li:not([data-off="true"])';

async function turns(page: Page, way: 'back' | 'next'): Promise<boolean> {
  const arrow = page.locator(`[data-pages="${way}"]`);
  return (await arrow.isVisible()) && (await arrow.getAttribute('aria-disabled')) !== 'true';
}

/** Back to the first page, however far the grid has turned. */
export async function firstPage(page: Page): Promise<void> {
  while (await turns(page, 'back')) await page.locator('[data-pages="back"]').click();
}

/** Turns to the page that shows `tile`, as a child would with the arrows. */
export async function turnTo(page: Page, tile: Locator): Promise<void> {
  // A grid that has not rendered or measured itself shows no tile, or every tile on one page.
  // Looking then would stop on the wrong page, so wait for its columns first.
  await page.locator('.wk-pages[style*="--wk-page-columns"]').first().waitFor();
  if (await tile.isVisible()) return;
  await firstPage(page);
  while (!(await tile.isVisible()) && (await turns(page, 'next'))) await page.locator('[data-pages="next"]').click();
}

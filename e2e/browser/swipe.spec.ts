import { expect, test, type Locator, type Page } from '@playwright/test';
import { AREA_PATH } from '../../src/activityShell/paths.ts';
import { savedProfiles } from '../shell/shellSupport.ts';
import { databaseWith, DEVICES, openTouchApp, swipe } from '../support/touchApp.ts';

/**
 * A finger on a page of tiles, in the iPhone and iPad build. Chromium only: Playwright draws a
 * finger in WebKit with the mouse, which turns no page.
 */

/**
 * The iPad leaves the end of a slid touch cancelable when nothing scrolled, which is where the app
 * turns a slide into a tap. Chromium's emulated touch screen never does here, so give it the
 * iPad's answer. The touches themselves are real input.
 */
function cancelableTouchEnd(): void {
  const prevented = new WeakSet<Event>();
  Object.defineProperties(TouchEvent.prototype, {
    cancelable: { get: () => true },
    defaultPrevented: {
      get(this: Event) {
        return prevented.has(this);
      },
    },
    preventDefault: {
      value(this: Event) {
        prevented.add(this);
        Event.prototype.preventDefault.call(this);
      },
    },
  });
}

const child = { id: 'e2e-child', avatarId: 'fox', colorId: 'sky', band: 'band-6-8' } as const;
const AREA = AREA_PATH('early-learning');

test.use({ ...DEVICES['iPhone landscape'], hasTouch: true, isMobile: true });

/** The first tile of the page showing. */
const firstTile = (page: Page) => page.locator('.wk-pages-list > li[data-off="false"] .wk-tile').first();

/** A finger that goes `across` points sideways through the middle of a tile, and stays on it. */
async function slide(page: Page, tile: Locator, across: number): Promise<void> {
  const box = await tile.boundingBox();
  if (box === null) throw new Error('The tile is not on screen.');
  expect(box.width, 'the finger stays on the tile').toBeGreaterThan(Math.abs(across));
  const y = box.y + box.height / 2;
  const middle = box.x + box.width / 2;
  await swipe(page, { x: middle - across / 2, y }, { x: middle + across / 2, y });
}

async function openArea(page: Page): Promise<void> {
  await expect(page.getByRole('navigation').first()).toBeVisible();
  await page.evaluate((path) => {
    window.location.hash = `#${path}`;
  }, AREA);
  await expect(page.locator('.wk-pages[data-paged="true"]')).toBeVisible();
}

const onTheArea = (page: Page) => expect(page).toHaveURL(new RegExp(`#${AREA}$`));
const opened = (page: Page) => expect(page).not.toHaveURL(new RegExp(`#${AREA}$`));

test.beforeEach(async ({ context, page }) => {
  await context.addInitScript(cancelableTouchEnd);
  await openTouchApp(context, page, databaseWith(savedProfiles([child], child.id)));
  await openArea(page);
});

test('a swipe that starts and ends on one tile turns the page and opens nothing', async ({ page }) => {
  const first = await firstTile(page).innerText();
  await slide(page, firstTile(page), -100);
  await expect(firstTile(page)).not.toHaveText(first);
  await onTheArea(page);
  await slide(page, firstTile(page), 100);
  await expect(firstTile(page)).toHaveText(first);
  await onTheArea(page);
  // Nor at the first page, where there is no page to turn to.
  await slide(page, firstTile(page), 100);
  await expect(firstTile(page)).toHaveText(first);
  await onTheArea(page);
});

test('a tap that wobbles still opens the tile', async ({ page }) => {
  await slide(page, firstTile(page), 24);
  await opened(page);
});

test('a key still opens a tile after a swipe', async ({ page }) => {
  await slide(page, firstTile(page), -100);
  await firstTile(page).press('Enter');
  await opened(page);
});

test('switch control still opens a tile after a swipe', async ({ page }) => {
  await slide(page, firstTile(page), -100);
  // Switch control and screen readers click the control itself, with no finger or key.
  await firstTile(page).evaluate((tile: HTMLElement) => tile.click());
  await opened(page);
});

import type { Page } from '@playwright/test';

/**
 * Moves the app's session clock forward as a child playing would, so a session length runs out
 * without waiting. Time with no input is not play, so it does something at least once a minute.
 * The app exposes the clock only under test (src/app/testClock.ts).
 */
export async function advanceClock(page: Page, ms: number): Promise<void> {
  await page.evaluate((total) => {
    const clock = window.wkcTestClock;
    if (clock === undefined) throw new Error('The app has no test clock. Is WKC_TEST=1 set?');
    let left = total;
    for (;;) {
      document.body.dispatchEvent(new PointerEvent('pointermove', { bubbles: true }));
      if (left <= 0) break;
      clock.advance(Math.min(left, 60_000));
      left -= 60_000;
    }
  }, ms);
}

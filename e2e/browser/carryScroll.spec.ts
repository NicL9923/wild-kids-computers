import { expect, test } from '@playwright/test';
import { ACTIVITY_PATH } from '../../src/activityShell/paths.ts';
import sorter from '../../src/features/toy-desktop/lessons/teach-the-sorter/activity.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { goTo, openBrowserApp } from '../support/browserProfile.ts';

// The stage is shorter than its cards and boxes here, so it scrolls.
const SMALL_WINDOW = { width: 1024, height: 640 };

for (const how of ['drag', 'click'] as const) {
  test(`a card carried by ${how} stays at the pointer while its page scrolls, and never pushes the boxes away`, async ({
    page,
  }) => {
    await page.setViewportSize(SMALL_WINDOW);
    await openBrowserApp(page, {
      band: 'band-9-12',
      seed: 7,
      settings: { textSize: 'larger', letterSpacing: 'wider', captions: true },
    });
    await goTo(page, ACTIVITY_PATH(sorter.id), '.tts-card');
    await expectAccessible(page);
    const card = page.locator('.tts-tray .tts-card').first();
    const boxes = page.locator('.tts-box');
    /** How far the card's middle is from the pointer. */
    const away = (from: { x: number; y: number }) =>
      card.evaluate((element, at) => {
        const box = element.getBoundingClientRect();
        return Math.hypot(box.left + box.width / 2 - at.x, box.top + box.height / 2 - at.y);
      }, from);
    /** How far the stage is scrolled, and how far it can go with nothing carried. */
    const scrolled = () =>
      card.evaluate((element) => {
        let top = 0;
        for (let around = element.parentElement; around !== null; around = around.parentElement)
          top += around.scrollTop;
        return top;
      });
    await page.mouse.move(512, 500);
    for (let turns = 0; turns < 9; turns += 1) await page.mouse.wheel(0, 120);
    await expect.poll(scrolled).toBeGreaterThan(0);
    // Read once it has come to rest.
    let end = -1;
    await expect
      .poll(async () => {
        const before = end;
        end = await scrolled();
        return end === before;
      })
      .toBe(true);
    for (let turns = 0; turns < 9; turns += 1) await page.mouse.wheel(0, -120);
    await expect.poll(scrolled).toBe(0);

    const box = await card.boundingBox();
    if (box === null) throw new Error('The card is not on screen.');
    const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    if (how === 'click') {
      await page.mouse.up();
      // It keeps to the pointer before the pointer has moved, too.
      await page.mouse.wheel(0, 60);
      await expect.poll(scrolled).toBeGreaterThan(0);
      await expect.poll(() => away(start)).toBeLessThan(2);
    }
    const low = { x: 275, y: 500 };
    await page.mouse.move(low.x, low.y, { steps: 5 });
    for (let turns = 0; turns < 9; turns += 1) {
      await page.mouse.wheel(0, 120);
      await expect.poll(() => away(low)).toBeLessThan(2);
    }
    await expect.poll(scrolled).toBeLessThanOrEqual(end + 1);
    await expect(boxes.first()).toBeInViewport({ ratio: 0.5 });

    const target = await boxes.first().boundingBox();
    if (target === null) throw new Error('The box is not on screen.');
    await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 3 });
    await expect(boxes.first()).toHaveAttribute('data-carry-over', 'true');
    if (how === 'click') await page.mouse.down();
    await page.mouse.up();
    await expect(boxes.first().locator('.tts-card')).toHaveCount(1);
    await expectAccessible(page);
  });
}

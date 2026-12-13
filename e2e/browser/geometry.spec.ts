import { expect, test, type Page } from '@playwright/test';
import { settledCenter } from '../support/geometry.ts';

/** Start each layout change on the frame after a measurement, regardless of runner speed. */
async function buttonAt(page: Page, ...positions: (number | null)[]) {
  await page.setContent('<button style="position:absolute;left:10px;top:20px;width:40px;height:30px"></button>');
  const button = page.locator('button');
  await button.evaluate((element, changes) => {
    const measure = element.getBoundingClientRect.bind(element);
    element.getBoundingClientRect = () => {
      const next = changes.shift();
      requestAnimationFrame(() => {
        if (next === null) element.remove();
        else if (next !== undefined) element.style.left = `${next}px`;
      });
      return measure();
    };
  }, positions);
  return button;
}

test('a stationary control returns its center', async ({ page }) => {
  expect(await settledCenter(await buttonAt(page))).toEqual({ x: 30, y: 35 });
});

test('a moving control waits for matching frames before the real click', async ({ page }) => {
  const button = await buttonAt(page, 10.25, 140, 280);
  const point = await settledCenter(button);
  await page.mouse.click(point.x, point.y);
  await expect(button).toBeFocused();
  expect(point).toEqual({ x: 300, y: 35 });
});

test('a slider tolerates less than half a pixel and uses the newest position', async ({ page }) => {
  const button = await buttonAt(page, 10.5, 10.75, 30);
  expect(await settledCenter(button, 0.5)).toEqual({ x: 30.75, y: 35 });
});

test('a disappearing control reports its last box and the missing measurement', async ({ page }) => {
  const button = await buttonAt(page, 110, null);
  await expect(settledCenter(button)).rejects.toThrow(/Last two boxes: \[\{.*"x":110,.*\},null\]/);
});

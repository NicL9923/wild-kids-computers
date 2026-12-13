import type { Locator } from '@playwright/test';

/**
 * Raw mouse input needs a point that survives layout and movement between frames.
 * Measure in the app's main viewport. Desktop windows must settle exactly, while
 * a gliding slider can finish with a fraction of a CSS pixel left to travel.
 */
export async function settledCenter(locator: Locator, tolerance = 0): Promise<{ x: number; y: number }> {
  return locator.evaluate(
    async (element, epsilon) => {
      const deadline = performance.now() + 5_000;
      const matches = (a: number, b: number) => a === b || Math.abs(a - b) < epsilon;
      let previous: DOMRect | null = null;
      for (;;) {
        await new Promise<number>(requestAnimationFrame);
        const box = element.checkVisibility({ visibilityProperty: true }) ? element.getBoundingClientRect() : null;
        if (
          previous &&
          box &&
          matches(previous.x, box.x) &&
          matches(previous.y, box.y) &&
          matches(previous.width, box.width) &&
          matches(previous.height, box.height)
        ) {
          return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
        }
        if (!box || performance.now() >= deadline) {
          throw new Error(`Target disappeared or kept moving. Last two boxes: ${JSON.stringify([previous, box])}`);
        }
        previous = box;
      }
    },
    tolerance,
    { timeout: 5_000 },
  );
}

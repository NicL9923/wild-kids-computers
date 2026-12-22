/**
 * How a page laid out from a minimum size fits a smaller view. Electron zooms the window
 * (electron/main/windowFit.ts) and the touch app sets its viewport (src/platform/viewportFit.ts),
 * both from this one rule, so a screen that fits on one fits on the other.
 */

/**
 * The smallest page the app lays out for, in CSS pixels. Every screen is designed and tested
 * from this size up.
 */
export const MIN_LAYOUT = { width: 1024, height: 640 } as const;

/** The smallest comfortable thing to touch, in points on the glass, from Apple's guidance. */
export const TOUCH_TARGET_POINTS = 44;

interface Size {
  readonly width: number;
  readonly height: number;
}

/**
 * The page zoom that keeps the layout at least MIN_LAYOUT. A tiling compositor such as Hyprland
 * gives a window whatever tile it has, often half a 1080p screen, and a smaller layout clipped
 * the paint studio's tools and colors. Below the minimum the whole page shrinks to fit instead,
 * so nothing is cut off. At or above it the zoom stays 1.
 */
export function fitZoomFactor(size: Size): number {
  if (!(size.width > 0 && size.height > 0)) return 1;
  return Math.min(1, size.width / MIN_LAYOUT.width, size.height / MIN_LAYOUT.height);
}

/**
 * The same fit for a mobile web view: the layout width to ask for and the scale that shows it.
 * The view keeps its shape, so the layout height follows from the width. The width rounds up,
 * so rounding never leaves the layout a pixel short.
 */
export function fitViewport(size: Size): { width: number; scale: number } {
  const factor = fitZoomFactor(size);
  if (factor === 1) return { width: Math.round(size.width), scale: 1 };
  // The small allowance keeps 1024.0000000001 from rounding up to 1025.
  const width = Math.ceil(size.width / factor - 1e-6);
  return { width, scale: size.width / width };
}

/** The layout size, in CSS pixels, that shows as TOUCH_TARGET_POINTS at this scale. */
export function touchTargetFloor(scale: number): number {
  return Math.ceil(TOUCH_TARGET_POINTS / scale - 1e-6);
}

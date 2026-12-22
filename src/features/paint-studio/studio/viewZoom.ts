/**
 * Looking closer at the paper. The view is a CSS transform on the picture inside a fixed window:
 * scale it, then shift it by (x, y) screen pixels. Every function here is pure.
 */

export interface View {
  readonly scale: number;
  readonly x: number;
  readonly y: number;
}

interface Point {
  readonly x: number;
  readonly y: number;
}

/** The size of the window on the paper, which is the picture's size when all of it shows. */
export interface WindowSize {
  readonly width: number;
  readonly height: number;
}

export const WHOLE: View = Object.freeze({ scale: 1, x: 0, y: 0 });
/** The closest the zoom buttons go, one step at a time. */
const ZOOM_STEPS = [1, 1.5, 2, 3, 4] as const;
export const MAX_ZOOM = 4;

const between = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

/** The view kept within its limits, so the window never shows anything beside the paper. */
export function clampView(view: View, size: WindowSize): View {
  const scale = between(view.scale, 1, MAX_ZOOM);
  return {
    scale,
    x: between(view.x, size.width * (1 - scale), 0),
    y: between(view.y, size.height * (1 - scale), 0),
  };
}

/** Zooms to `scale`, moving what was under `anchor` in the window to `to`. */
export function zoomAt(view: View, scale: number, anchor: Point, to: Point, size: WindowSize): View {
  const next = between(scale, 1, MAX_ZOOM);
  const grown = next / view.scale;
  return clampView({ scale: next, x: to.x - (anchor.x - view.x) * grown, y: to.y - (anchor.y - view.y) * grown }, size);
}

/** The scale one button press away, in or out. */
export function zoomStep(scale: number, direction: 1 | -1): number {
  const steps = direction === 1 ? ZOOM_STEPS : ZOOM_STEPS.toReversed();
  return steps.find((step) => (step - scale) * direction > 0.01) ?? scale;
}

/** The view that puts the picture's point under `at`, a place in the window, at its middle. */
export function centerOn(view: View, at: Point, size: WindowSize): View {
  return zoomAt(view, view.scale, at, { x: size.width / 2, y: size.height / 2 }, size);
}

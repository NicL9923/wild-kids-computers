import { fitViewport, touchTargetFloor } from '../core/platform/layoutFit.ts';

/**
 * The largest floor asked for. A narrow iPad split would ask for 120 px, at which the paint screen
 * no longer fits; 96 px fits every screen and is 35 points there.
 */
const MAX_TARGET_FLOOR = 96;

const EDITABLE = 'input, textarea, [contenteditable]';

/**
 * The phone and tablet counterpart of the desktop window fit (electron/main/windowFit.ts): a web
 * view smaller than the layout asks, through its viewport meta, for a wider page shown smaller.
 * The scale is locked, so a pinch or a double tap cannot zoom the page. It also tells the styles
 * how large a target must be in the page to stay 44 points on the glass.
 *
 * Returns a function that stops.
 */
export function keepViewportFitted(page: Window): () => void {
  const meta = page.document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  const viewport = page.visualViewport;
  if (meta === null || viewport === null || viewport === undefined) return () => undefined;
  let width = 0;

  const fit = () => {
    // The view's size in points, whatever scale the page is showing at now.
    const view = { width: viewport.width * viewport.scale, height: viewport.height * viewport.scale };
    if (!(view.width > 0 && view.height > 0)) return;
    // A software keyboard takes height only. Refitting then would shrink the page under the
    // adult's fingers.
    const typing = page.document.activeElement?.matches(EDITABLE) === true;
    if (typing && Math.abs(view.width - width) < 1) return;
    width = view.width;
    const fitted = fitViewport(view);
    const scale = String(fitted.scale);
    const layout = fitted.scale === 1 ? 'device-width' : String(fitted.width);
    const content = `width=${layout}, initial-scale=${scale}, minimum-scale=${scale}, maximum-scale=${scale}, user-scalable=no`;
    if (meta.content !== content) meta.content = content;
    const floor = Math.min(MAX_TARGET_FLOOR, touchTargetFloor(fitted.scale));
    page.document.documentElement.style.setProperty('--wk-target-floor', `${String(floor)}px`);
  };

  fit();
  viewport.addEventListener('resize', fit);
  return () => viewport.removeEventListener('resize', fit);
}

import { FIRST_SCREEN_MARK } from '../core/platform/firstScreen.ts';

/**
 * Logs the mark once, after the first screen has painted. Every screen a launch can open on has
 * a `main` landmark. The loading moment and the try-again screens have none.
 */
export function reportFirstScreen(container: Element): void {
  let waiting = false;
  const observer = new MutationObserver(check);
  function check(): void {
    if (waiting || container.querySelector('main') === null) return;
    waiting = true;
    // The first frame runs before the screen is painted, the second after.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        waiting = false;
        if (container.querySelector('main') === null) return;
        observer.disconnect();
        console.info(FIRST_SCREEN_MARK);
      }),
    );
  }
  observer.observe(container, { childList: true, subtree: true });
  check();
}

/** What a software keyboard opens for. */
export const EDITABLE = 'input, textarea, [contenteditable]';

/**
 * When to look, in milliseconds after typing ends or the view changes. The keyboard takes about a
 * third of a second to leave, and WebKit sends no event once it has.
 */
const LOOKS = [0, 100, 300, 600, 1000, 1500];

/**
 * WebKit slides the page up to show a text box above the software keyboard. When the keyboard
 * leaves, the page is drawn back in place, but WebKit can go on answering touches as though it
 * were still slid up, so each tap lands on what is lower down. Asking for the scroll position the
 * page should have puts the two back together.
 *
 * Returns a function that stops.
 */
export function keepPageInPlaceAfterTyping(page: Window): () => void {
  const viewport = page.visualViewport;
  if (viewport === null || viewport === undefined) return () => undefined;
  const { document } = page;
  let looks: number[] = [];

  const putBack = () => {
    if (document.activeElement?.matches(EDITABLE) === true) return;
    // The zoom is locked, so with no keyboard the view never sits lower than the page's own scroll.
    if (viewport.offsetTop < 1) return;
    const lowest = Math.max(0, document.documentElement.scrollHeight - viewport.height);
    page.scrollTo(page.scrollX, Math.min(viewport.pageTop, lowest));
  };
  const cancel = () => {
    for (const look of looks) page.clearTimeout(look);
    looks = [];
  };
  const lookForAWhile = () => {
    cancel();
    looks = LOOKS.map((delay) => page.setTimeout(putBack, delay));
  };

  document.addEventListener('focusout', lookForAWhile);
  viewport.addEventListener('resize', lookForAWhile);
  return () => {
    cancel();
    document.removeEventListener('focusout', lookForAWhile);
    viewport.removeEventListener('resize', lookForAWhile);
  };
}
